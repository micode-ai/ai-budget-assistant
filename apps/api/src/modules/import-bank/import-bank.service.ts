import { Injectable, Logger, BadRequestException, Optional } from '@nestjs/common';
import { GroupBudgetMirrorService } from '../groups/group-budget-mirror.service';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../database/prisma.service';
import { ImportBatchesService } from '../import-batches/import-batches.service';
import { MappingService } from './mapping/mapping.service';
import { TelegramService } from '../telegram/telegram.service';
import { AnomalyService } from '../anomaly/anomaly.service';
import { MerchantRulesService } from '../merchant-rules/merchant-rules.service';
import { normalizeMerchantPL } from './merchants/merchants-pl';
import { decodeCsvBuffer, isOfxText, type EncodingHint } from './utils/encoding';
import { isPdfBuffer, extractPdfText } from './utils/pdf-text';
import { toPdfPasswordError } from '../../common/pdf/pdf-password';
import { isXlsxBuffer, xlsxToCsv } from './utils/xlsx-to-csv';
import { headerFingerprint } from './utils/header-fingerprint';
import { sniffDelimiter } from './utils/delimiter';
import { peekHeaders, peekSampleRows, countParseFailures } from './utils/csv-preview';
import { SignatureService } from './ai/signature.service';
import { ImportBankAiPreviewService } from './ai-preview.service';
import { ImportBankAiPdfService } from './ai-pdf.service';
import { ImportBankDedupService } from './import-bank-dedup.service';
import { OwnTransferPairingService } from './own-transfer-pairing.service';
import { OWN_CATEGORY_SOURCES, loadChosenCategories, resolveCategoryId, preloadCategories } from './import-bank-category.util';
import { getParserById, detectParser, detectPdfParser } from './parsers/registry';
import type { BankParser } from './parsers/parser.interface';
import type {
  BankImportPreviewResponse,
  BankImportCommitResponse,
} from '@budget/shared-types';
import type { BankImportCommitBodyDto, RequestBankBodyDto } from './dto';
import { logFireAndForget } from '../../common/utils/fire-and-forget';

/** Rows per createMany statement — well under Postgres's 65535 bind-parameter cap at ~14 columns. */
const INSERT_CHUNK_SIZE = 1000;
/** Upper bound for the commit transaction; ~12k rows in batches take a few seconds. */
const COMMIT_TX_TIMEOUT_MS = 120_000;

async function insertInChunks(
  createMany: (data: Record<string, unknown>[]) => Promise<{ count: number }>,
  rows: Record<string, unknown>[],
): Promise<number> {
  let count = 0;
  for (let i = 0; i < rows.length; i += INSERT_CHUNK_SIZE) {
    count += (await createMany(rows.slice(i, i + INSERT_CHUNK_SIZE))).count;
  }
  return count;
}

export interface PreviewOptions {
  bankId?: BankParser['id'];
  mappingId?: string;
  encoding?: EncodingHint;
  inlineMapping?: import('@budget/shared-types').ColumnMapping;
  delimiter?: string;
  amountFormat?: 'polish' | 'standard';
  dateFormat?: 'auto' | 'DD.MM.YYYY' | 'DD-MM-YYYY' | 'YYYY-MM-DD';
  /** Opens a locked PDF, for this request only: never stored or logged. */
  password?: string;
}

@Injectable()
export class ImportBankService {
  private readonly logger = new Logger(ImportBankService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly importBatches: ImportBatchesService,
    private readonly mapping: MappingService,
    private readonly telegram: TelegramService,
    private readonly anomaly: AnomalyService,
    private readonly merchantRules: MerchantRulesService,
    private readonly signatures: SignatureService,
    private readonly aiPreview: ImportBankAiPreviewService,
    private readonly aiPdf: ImportBankAiPdfService,
    private readonly dedup: ImportBankDedupService,
    private readonly ownTransfers: OwnTransferPairingService,
    // ABA-660: imports bypass ExpenseCreatedHooksService, so the budget mirror's matcher runs here.
    @Optional() private readonly groupMirror?: GroupBudgetMirrorService,
  ) {}

  /**
   * Forward a "please support my bank" request to the ops Telegram chat (the
   * app owner) — bank name, optional notes, optional sample statement file.
   * Never sent to the requesting user. Returns { ok } reflecting delivery.
   */
  async requestBank(
    user: { name: string; email: string },
    dto: RequestBankBodyDto,
    file?: Express.Multer.File,
  ): Promise<{ ok: boolean }> {
    const esc = (s: string) =>
      (s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    const lines = [
      '🏦 <b>New bank import request</b>',
      '',
      `Bank: <b>${esc(dto.bankName)}</b>`,
      `From: ${esc(user.name)} (${esc(user.email)})`,
    ];
    if (dto.notes?.trim()) lines.push('', `Notes: ${esc(dto.notes.trim())}`);
    if (file) lines.push('', `Attached: ${esc(file.originalname)} (${Math.round(file.size / 1024)} KB)`);

    const sent = await this.telegram.sendMessage(lines.join('\n'));
    if (file?.buffer?.length) {
      await this.telegram.sendDocument(
        file.buffer,
        file.originalname || 'statement',
        `Sample statement for: ${esc(dto.bankName)}`,
      );
    }
    return { ok: sent };
  }

  /**
   * Every preview path (CSV, PDF, AI) funnels through here, so the own-account
   * transfer suggestions are attached once. A failure in the matcher must never
   * fail the preview — it is an optional extra.
   */
  async parsePreview(
    accountId: string,
    userId: string,
    fileBuffer: Buffer,
    opts: PreviewOptions,
  ): Promise<BankImportPreviewResponse> {
    const preview = await this.parsePreviewRows(accountId, userId, fileBuffer, opts);
    if (preview.status !== 'parsed' || !preview.rows?.length) return preview;
    try {
      const suggestions = await this.ownTransfers.findSuggestions(accountId, userId, preview.rows);
      if (suggestions.length > 0) preview.transferSuggestions = suggestions;
    } catch (e) {
      this.logger.warn(`Own-transfer matching failed: ${(e as Error).message}`);
    }
    return preview;
  }

  private async parsePreviewRows(
    accountId: string,
    userId: string,
    fileBuffer: Buffer,
    opts: PreviewOptions,
  ): Promise<BankImportPreviewResponse> {
    // PDF statements (e.g. Erste) go through a separate text-extraction path;
    // CSV header/mapping/fingerprint logic does not apply to them.
    if (isPdfBuffer(fileBuffer)) {
      return this.parsePdfPreview(accountId, userId, fileBuffer, opts);
    }

    let text: string;
    if (isXlsxBuffer(fileBuffer)) {
      try {
        text = await xlsxToCsv(fileBuffer);
      } catch {
        throw new BadRequestException({ code: 'PARSE_FAILED', message: 'Unreadable spreadsheet' });
      }
    } else {
      try {
        text = decodeCsvBuffer(fileBuffer, opts.encoding ?? 'auto');
      } catch {
        throw new BadRequestException({ code: 'ENCODING_UNKNOWN' });
      }
    }

    // OFX is self-describing: no header row, column mapping or AI inference
    // applies, whichever bank was picked.
    if (isOfxText(text)) {
      const ofx = getParserById('ofx')!;
      const result = ofx.parse(text);
      const total = text.match(/<STMTTRN>/gi)?.length ?? 0;
      const errors = Math.max(0, total - result.rows.length - (result.ignoredRows ?? 0));
      return this.dedup.buildPreviewResponse(accountId, ofx, result.rows, errors);
    }

    const delimiter = sniffDelimiter(text);
    const headers = peekHeaders(text, delimiter);
    const sampleRows = peekSampleRows(text, 3, delimiter);
    const fingerprint = headerFingerprint(headers);

    let parser: BankParser | undefined;
    let columnMapping: import('@budget/shared-types').ColumnMapping | undefined;

    if (opts.mappingId) {
      const saved = await this.prisma.csvImportMapping.findFirst({
        where: { id: opts.mappingId, accountId },
      });
      if (!saved) throw new BadRequestException('Mapping not found');
      parser =
        getParserById((saved.bankId ?? 'universal') as BankParser['id']) ??
        getParserById('universal');
      columnMapping = saved.mapping as unknown as import('@budget/shared-types').ColumnMapping;
    } else if (opts.bankId) {
      parser = getParserById(opts.bankId);
      if (!parser) throw new BadRequestException('Unknown bankId');
    } else {
      let saved = await this.mapping.findByFingerprint(accountId, fingerprint);
      if (!saved && delimiter !== ';') {
        // Before delimiter sniffing, peekHeaders hardcoded ';', so a comma-
        // or tab-delimited export produced a single merged header cell and
        // was fingerprinted on THAT string. Retry once against the legacy
        // fingerprint so an account's mapping saved under it isn't silently
        // orphaned, then re-key the row so this fallback is needed only once.
        const legacyFingerprint = headerFingerprint(peekHeaders(text, ';'));
        saved = await this.mapping.findByFingerprint(accountId, legacyFingerprint);
        if (saved) {
          void this.mapping
            .rekey(saved.id, fingerprint)
            .catch(logFireAndForget(this.logger, 'ImportBankService.rekeyMapping'));
        }
      }
      if (saved) {
        parser =
          getParserById((saved.bankId ?? 'universal') as BankParser['id']) ??
          getParserById('universal');
        columnMapping = saved.mapping as unknown as import('@budget/shared-types').ColumnMapping;
      } else {
        parser = detectParser(headers, sampleRows);
      }
    }

    if (opts.inlineMapping) {
      parser = getParserById('universal')!;
      columnMapping = opts.inlineMapping;
    }

    if (!parser) {
      return this.aiPreview.tryAiMapping(accountId, userId, text, headers, fingerprint, delimiter);
    }

    let parsed: ReturnType<BankParser['parse']>;
    try {
      parsed = parser.parse(text, {
        columnMapping,
        delimiter: opts.delimiter,
        amountFormat: opts.amountFormat,
        dateFormat: opts.dateFormat,
      });
    } catch (e: any) {
      throw new BadRequestException({ code: 'PARSE_FAILED', message: e.message });
    }

    // A parser the USER picked is forced without detect(), so a file that is
    // not in the shape it expects yields zero rows with no error at all — the
    // user sees an empty preview and has nowhere to go. Money Manager exports
    // did exactly that: our parser was written from Realbyte's import template,
    // and a real export named its columns differently. Hand such a file to the
    // path an unrecognised upload would take (another parser's detect(), then
    // AI mapping) instead of returning the empty result.
    const userPicked = Boolean(opts.bankId) && !opts.mappingId && !opts.inlineMapping;
    if (userPicked && parsed.rows.length === 0) {
      this.logger.warn(
        `Picked parser "${parser.id}" parsed 0 rows; falling back (headers: ${headers.length})`,
      );
      const detected = detectParser(headers, sampleRows);
      if (detected && detected.id !== parser.id) {
        const reparsed = detected.parse(text, { delimiter: opts.delimiter });
        if (reparsed.rows.length > 0) {
          const errors = countParseFailures(text, reparsed.rows.length + (reparsed.ignoredRows ?? 0));
          return this.dedup.buildPreviewResponse(accountId, detected, reparsed.rows, errors, fingerprint);
        }
      }
      return this.aiPreview.tryAiMapping(accountId, userId, text, headers, fingerprint, delimiter);
    }

    const parseErrors = countParseFailures(text, parsed.rows.length + (parsed.ignoredRows ?? 0));
    return this.dedup.buildPreviewResponse(accountId, parser, parsed.rows, parseErrors, fingerprint, parsed.balances);
  }

  /** PDF statement path: extract text, pick a PDF parser, then shared dedup. */
  private async parsePdfPreview(
    accountId: string,
    userId: string,
    fileBuffer: Buffer,
    opts: PreviewOptions,
  ): Promise<BankImportPreviewResponse> {
    let text: string;
    try {
      text = await extractPdfText(fileBuffer, undefined, opts.password);
    } catch (e: any) {
      const locked = toPdfPasswordError(e, opts.password);
      if (locked) throw locked;
      throw new BadRequestException({ code: 'PARSE_FAILED', message: e.message });
    }

    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    let parser: BankParser | undefined;
    if (opts.bankId) {
      parser = getParserById(opts.bankId);
      if (!parser) throw new BadRequestException('Unknown bankId');
      if ((parser.format ?? 'csv') !== 'pdf') {
        throw new BadRequestException({ code: 'PARSE_FAILED', message: 'Selected bank does not accept PDF' });
      }
    } else {
      parser = detectPdfParser(lines);
    }

    if (!parser) {
      return this.aiPdf.tryAiExtraction(accountId, userId, text, lines, fileBuffer, opts.password);
    }

    let parsed: ReturnType<BankParser['parse']>;
    try {
      parsed = parser.parse(text);
    } catch (e: any) {
      throw new BadRequestException({ code: 'PARSE_FAILED', message: e.message });
    }

    return this.dedup.buildPreviewResponse(accountId, parser, parsed.rows, 0);
  }

  async commit(
    accountId: string,
    userId: string,
    dto: BankImportCommitBodyDto,
  ): Promise<BankImportCommitResponse> {
    const toImport = dto.rows.filter((r) => !r.alreadyImported);
    let createdExpenses = 0;
    let createdIncomes = 0;
    let createdExchanges = 0;
    let createdTransfers = 0;
    let skippedTransferPairs = 0;
    let skippedDuplicates = 0;
    let batchId: string | undefined;
    let checkedExpenses = 0;
    const markCleared = dto.markCleared === true;
    const confirmedIds = markCleared ? [...new Set(dto.confirmedExpenseIds ?? [])] : [];
    const createdExpenseIds: string[] = [];

    const categoryCache = new Map<string, string | null>();
    const isWise = dto.bankId === 'wise';
    const source = isWise ? 'wise' : `bank:${dto.bankId ?? 'universal'}`;
    const merchantRulesMap = await this.merchantRules.getRulesMap(accountId);

    // Pre-filter duplicate externalRefs BEFORE opening the transaction (ABA-313).
    // Postgres aborts the ENTIRE transaction on the first unique-constraint
    // violation (`account_id, external_ref`); every subsequent statement then
    // fails with 25P02 ("current transaction is aborted"). So catching P2002 and
    // continuing inside the tx crashes the whole import. Removing duplicates up
    // front — both already-in-DB and repeats within this batch — means the
    // constraint never fires. (Covers the gaps the preview's alreadyImported flag
    // misses: intra-file repeats, and rows imported between preview and commit.)
    const rowsToInsert = await this.dedup.dropDuplicateRows(accountId, toImport);
    skippedDuplicates += toImport.length - rowsToInsert.length;

    // Resolve — and where needed create — every category the rows reference,
    // BEFORE the transaction opens, for the same reason duplicates are dropped
    // above: a P2002 inside a Postgres transaction poisons it, and creating a
    // category the account already has under a different case would fire the
    // `(account_id, name, type)` constraint mid-import.
    const chosenCategories = await loadChosenCategories(this.prisma, accountId, rowsToInsert);
    const chosenFor = (row: { kind: string; categoryId?: string }) =>
      row.categoryId && chosenCategories.get(row.categoryId) === row.kind ? row.categoryId : null;
    // A row with a chosen category must not create the one its parser guessed.
    // A Wise hint is an English guess: it may pick an existing category, never create one.
    if (!isWise) {
      await preloadCategories(
        this.prisma, accountId, rowsToInsert.filter((r) => !chosenFor(r)), categoryCache, OWN_CATEGORY_SOURCES.has(dto.bankId ?? ''),
      );
    }

    // Counterpart rows for accepted own-account transfer pairs, loaded outside
    // the transaction like everything else here.
    const pairCandidates = await this.ownTransfers.loadForCommit(
      accountId, userId, rowsToInsert, dto.transferPairs,
    );

    // Rows go in through batched createMany, not one `create` each: a ten-year
    // Monefy history is ~12k rows, and per-row INSERTs inside an interactive
    // transaction overran Prisma's 5 s default timeout, rolling the whole
    // import back. The timeout is raised as well, for the same reason the
    // backup restore raises it — the work is bounded by the file, not by us.
    await this.prisma.$transaction(async (tx) => {
      // Existing entries the statement confirms. Filtered again here: an id can be
      // stale (deleted, re-marked as cash) or come from another account.
      if (confirmedIds.length > 0) {
        const res = await tx.expense.updateMany({
          where: {
            accountId,
            isDeleted: false,
            isPlanned: false,
            isCleared: false,
            id: { in: confirmedIds },
            // `not: 'cash'` alone would drop the rows with no payment method (SQL NULL).
            OR: [{ paymentMethod: null }, { paymentMethod: { not: 'cash' } }],
          },
          data: { isCleared: true, updatedAt: new Date(), syncVersion: { increment: 1 } },
        });
        checkedExpenses = res.count;
      }
      // Nothing to insert (every line is already recorded): no empty batch in the history.
      if (rowsToInsert.length === 0) return;
      const batch = await this.importBatches.createBatch(tx as any, { accountId, userId, source, groupId: dto.importGroupId });
      batchId = batch;

      const expenses: Record<string, unknown>[] = [];
      const incomes: Record<string, unknown>[] = [];
      const exchanges: Record<string, unknown>[] = [];

      // Accepted pairs become ONE AccountTransfer each and their row is not
      // inserted as an expense/income (it would double-count the money).
      const paired = await this.ownTransfers.applyPairs(
        tx as any, { accountId, userId, batchId: batch }, rowsToInsert, dto.transferPairs, pairCandidates,
      );
      createdTransfers = paired.created;
      skippedTransferPairs = paired.skipped;

      for (const row of rowsToInsert) {
        if (paired.consumedRowIdx.has(row.idx)) continue;
        if (row.kind === 'expense') {
          // Apply user's learned merchant rule (higher priority than parser-suggested category)
          const normalizedMerchant = row.merchant?.trim().toLowerCase();
          const userRuleCategoryId = normalizedMerchant ? merchantRulesMap.get(normalizedMerchant) ?? null : null;

          const categoryId = chosenFor(row) ?? userRuleCategoryId ?? await resolveCategoryId(
            tx as any,
            accountId,
            row.suggestedCategoryName,
            categoryCache,
            'expense',
          );
          // The id is generated here because createMany returns no rows, and
          // anomaly detection below needs the ids of what was created.
          const id = randomUUID();
          expenses.push({
            id,
            accountId,
            userId,
            clientId: randomUUID(),
            amount: row.amount,
            currencyCode: row.currencyCode,
            description: row.description,
            // Re-normalize defensively (idempotent) in case an old client sent a raw merchant.
            merchant: (row.currencyCode === 'BRL' ? row.merchant : normalizeMerchantPL(row.merchant)) ?? null,
            date: new Date(row.date),
            source: 'import',
            // It came from the bank, so it is checked from the start.
            isCleared: markCleared,
            externalRef: row.externalRef,
            importBatchId: batch,
            // Card details only make sense on a card payment; unclear rows stay null.
            paymentMethod: row.paymentMethod ?? null,
            paymentCard: row.paymentMethod === 'card' ? row.paymentCard ?? null : null,
            ...(categoryId ? { categoryId } : {}),
          });
          createdExpenseIds.push(id);
        } else if (row.kind === 'income') {
          const categoryId = chosenFor(row) ?? await resolveCategoryId(
            tx as any,
            accountId,
            row.suggestedCategoryName,
            categoryCache,
            'income',
          );
          incomes.push({
            accountId,
            userId,
            clientId: randomUUID(),
            amount: row.amount,
            currencyCode: row.currencyCode,
            description: row.description,
            date: new Date(row.date),
            externalRef: row.externalRef,
            importBatchId: batch,
            ...(categoryId ? { categoryId } : {}),
          });
        } else if (row.kind === 'fx') {
          exchanges.push({
            accountId,
            userId,
            clientId: randomUUID(),
            fromCurrency: row.fxFromCurrency!,
            toCurrency: row.fxToCurrency!,
            fromAmount: row.fxFromAmount!,
            toAmount: row.fxToAmount!,
            exchangeRate: row.fxRate ?? 0,
            date: new Date(row.date),
            externalRef: row.externalRef,
            importBatchId: batch,
          });
        }
      }

      // Any failure here aborts and rolls back the whole import — a failed
      // statement poisons the Postgres transaction (25P02), so there is no
      // skip-and-continue. Duplicates were removed above, so a P2002 is only a
      // rare concurrent double-commit race, and a retry is safe (the pre-filter
      // then skips the rows that now exist).
      createdExpenses = await insertInChunks((data) => (tx as any).expense.createMany({ data }), expenses);
      createdIncomes = await insertInChunks((data) => (tx as any).income.createMany({ data }), incomes);
      createdExchanges = await insertInChunks((data) => (tx as any).currencyExchange.createMany({ data }), exchanges);

      await this.importBatches.finalizeBatch(tx as any, batch, createdExpenses + createdIncomes + createdExchanges + createdTransfers);
    }, { timeout: COMMIT_TX_TIMEOUT_MS, maxWait: 10_000 });

    // Fire-and-forget anomaly detection on the committed expenses.
    this.anomaly
      .checkExpenseBatch(accountId, userId, createdExpenseIds)
      .catch(logFireAndForget(this.logger, 'ImportBankService.checkExpenseBatch'));
    if (createdExpenses + createdIncomes + createdTransfers > 0) this.groupMirror?.afterPersonalWrite(accountId, userId);

    let savedMappingId: string | undefined;
    if (dto.saveMapping && dto.mapping && dto.headerFingerprint) {
      const saved = await this.mapping.create(accountId, {
        name: dto.saveMapping.name,
        headerFingerprint: dto.headerFingerprint,
        bankId: dto.bankId,
        mapping: dto.mapping,
        delimiter: dto.delimiter,
        encoding: dto.encoding,
        amountFormat: dto.amountFormat,
        dateFormat: dto.dateFormat,
      });
      savedMappingId = saved.id;
    }

    // Signature-dictionary bookkeeping — deliberately independent of
    // `saveMapping` above. "Save my own mapping for next time" and "tell the
    // global dictionary its guess was wrong" are two different client
    // decisions: a user can re-open the "Wrong? Tap to fix" mapper, change
    // one column, and commit WITHOUT ticking "save this mapping" — that is
    // still a correction. Conversely a plain AI-accepted import, or a trip
    // through the mapper where nothing was actually changed, must confirm,
    // not correct, even though it never went near `saveMapping` either.
    //
    // The signal is structural: does `dto.mapping` (what actually parsed
    // this file) differ from the mapping the dictionary currently serves for
    // this fingerprint? No stored signature (never inferred, or already
    // quarantined) or an unchanged mapping both confirm, matching the prior
    // behavior for those cases. This MUST stay mutually exclusive with
    // confirming, or correctedCount could never outnumber confirmedCount and
    // self-quarantine (signature.service.ts's isQuarantined) could never
    // fire, no matter how many users corrected the same bad mapping.
    if (dto.headerFingerprint) {
      const isCorrection = await this.aiPreview.isMappingCorrection(dto.headerFingerprint, dto.mapping);
      if (isCorrection) {
        void this.signatures
          .markCorrected(dto.headerFingerprint)
          .catch(logFireAndForget(this.logger, 'ImportBankService.markCorrected'));
      } else {
        // Fire-and-forget: never allowed to fail an import that already succeeded.
        void this.signatures
          .confirm(dto.headerFingerprint)
          .catch(logFireAndForget(this.logger, 'ImportBankService.confirmSignature'));
      }
    }

    return {
      createdExpenses,
      createdIncomes,
      createdExchanges,
      createdTransfers,
      skippedTransferPairs,
      skippedDuplicates,
      parseErrors: 0,
      savedMappingId,
      checkedExpenses,
      batchId,
    };
  }
}
