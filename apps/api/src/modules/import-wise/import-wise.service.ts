import { Injectable, Logger, BadRequestException, Optional } from '@nestjs/common';
import { GroupBudgetMirrorService } from '../groups/group-budget-mirror.service';
import { randomUUID } from 'crypto';
import * as Papa from 'papaparse';
import { PrismaService } from '../../database/prisma.service';
import { runExternalRefLookup } from '../../common/privacy/privacy-context';
import { ImportBatchesService } from '../import-batches/import-batches.service';
import { AnomalyService } from '../anomaly/anomaly.service';
import { MerchantRulesService } from '../merchant-rules/merchant-rules.service';
import { WiseImportCommitDto } from './dto';
import type { WiseImportPreviewResponse, WiseImportRow, WiseImportCommitResponse } from '@budget/shared-types';
import { logFireAndForget } from '../../common/utils/fire-and-forget';

export const MERCHANT_CATEGORY_HINTS: Record<string, string> = {
  UBER: 'Transport',
  BOLT: 'Transport',
  LYFT: 'Transport',
  WIZZAIR: 'Travel',
  RYANAIR: 'Travel',
  AIRBNB: 'Travel',
  'BOOKING.COM': 'Travel',
  LIDL: 'Groceries',
  ALDI: 'Groceries',
  AMAZON: 'Shopping',
  NETFLIX: 'Subscriptions',
  SPOTIFY: 'Subscriptions',
  STARBUCKS: 'Cafe & Restaurants',
  MCDONALD: 'Cafe & Restaurants',
};

interface WiseRawRow {
  'TransferWise ID': string;
  Date: string;
  Amount: string;
  Currency: string;
  Description: string;
  'Payment Reference': string;
  'Exchange From': string;
  'Exchange To': string;
  'Exchange Rate': string;
  'Exchange From Amount': string;
  'Exchange To Amount': string;
  'Payer Name': string;
  'Payee Name': string;
  Merchant: string;
  'Total fees': string;
  Note: string;
  'Card Last Four Digits'?: string;
}

/**
 * How a Wise expense was paid, from Wise's own description prefix (never the merchant name:
 * "Sent money to Card Factory" is a transfer). Anything else (fees, direct debits) stays blank.
 */
export function wisePaymentFields(
  kind: string,
  r: Pick<WiseRawRow, 'Description' | 'Card Last Four Digits'>,
): { paymentMethod?: 'card' | 'transfer'; paymentCard?: string } {
  if (kind !== 'expense') return {};
  const desc = (r.Description ?? '').trim();
  const last4 = (r['Card Last Four Digits'] ?? '').trim();
  if (/^card\s+transaction\b/i.test(desc) || /^\d{4}$/.test(last4)) {
    return { paymentMethod: 'card', ...(/^\d{4}$/.test(last4) ? { paymentCard: `•${last4}` } : {}) };
  }
  if (/^(?:sent\s+money|money\s+sent|transfer\s+to|wise\s+transfer)\b/i.test(desc)) return { paymentMethod: 'transfer' };
  return {};
}


// UTF-8 BOM that Wise prepends to CSV exports
const BOM_PATTERN = new RegExp('^\uFEFF');

function parseIsoDate(raw: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  const dateOnly = trimmed.split(/[\sT]/)[0];

  let m = dateOnly.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) {
    const [, y, mo, d] = m;
    return `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  m = dateOnly.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (m) {
    const [, d, mo, y] = m;
    return `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  const parsed = new Date(trimmed);
  if (!isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }

  return trimmed;
}

function suggestCategory(merchant: string | undefined): string | undefined {
  if (!merchant) return undefined;
  const upper = merchant.toUpperCase();
  for (const key of Object.keys(MERCHANT_CATEGORY_HINTS)) {
    if (upper.includes(key)) return MERCHANT_CATEGORY_HINTS[key];
  }
  return undefined;
}

@Injectable()
export class ImportWiseService {
  private readonly logger = new Logger(ImportWiseService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly importBatches: ImportBatchesService,
    private readonly anomaly: AnomalyService,
    private readonly merchantRules: MerchantRulesService,
    // ABA-660: imports bypass ExpenseCreatedHooksService, so the budget mirror's matcher runs here.
    @Optional() private readonly groupMirror?: GroupBudgetMirrorService,
  ) {}

  async parsePreview(
    accountId: string,
    _userId: string,
    fileBuffer: Buffer,
  ): Promise<WiseImportPreviewResponse> {
    const text = fileBuffer.toString('utf8').replace(BOM_PATTERN, '');

    const result = Papa.parse<WiseRawRow>(text, {
      header: true,
      skipEmptyLines: true,
    });

    if (result.errors.length > 0 && result.data.length === 0) {
      throw new BadRequestException('Failed to parse Wise CSV: ' + result.errors[0].message);
    }

    const rawRows = result.data;

    if (rawRows.length > 0 && !('TransferWise ID' in rawRows[0])) {
      throw new BadRequestException(
        'Unsupported CSV format: expected Wise statement columns (TransferWise ID, Date, Amount, ...)',
      );
    }

    const fxCandidates = rawRows.filter(
      (r) => r['Exchange From'] && r['Exchange To'] && r['Exchange From'] !== r['Exchange To'],
    );

    const pairedIds = new Set<string>();
    const fxRows: WiseImportRow[] = [];
    let idx = 0;

    for (let i = 0; i < fxCandidates.length; i++) {
      const rowA = fxCandidates[i];
      if (pairedIds.has(rowA['TransferWise ID'])) continue;

      const amtA = parseFloat(rowA.Amount);
      const ref = rowA['Payment Reference'];
      const date = rowA.Date;

      for (let j = i + 1; j < fxCandidates.length; j++) {
        const rowB = fxCandidates[j];
        if (pairedIds.has(rowB['TransferWise ID'])) continue;

        const amtB = parseFloat(rowB.Amount);

        if (
          rowB['Payment Reference'] === ref &&
          rowB.Date === date &&
          Math.sign(amtA) !== Math.sign(amtB)
        ) {
          const outRow = amtA < 0 ? rowA : rowB;
          const inRow = amtA < 0 ? rowB : rowA;
          const fxFromAmount = Math.abs(parseFloat(outRow.Amount));
          const fxToAmount = Math.abs(parseFloat(inRow.Amount));
          const fxRate = parseFloat(outRow['Exchange Rate']) || (fxToAmount / fxFromAmount);

          fxRows.push({
            idx: idx++,
            kind: 'fx',
            date: parseIsoDate(outRow.Date),
            amount: fxFromAmount,
            currencyCode: outRow.Currency,
            description: outRow.Description || outRow['Payment Reference'] || 'Currency exchange',
            externalRef: `wise:${outRow['TransferWise ID']}+${inRow['TransferWise ID']}`,
            alreadyImported: false,
            fxFromCurrency: outRow['Exchange From'],
            fxFromAmount,
            fxToCurrency: inRow['Exchange From'],
            fxToAmount,
            fxRate,
          });

          pairedIds.add(rowA['TransferWise ID']);
          pairedIds.add(rowB['TransferWise ID']);
          break;
        }
      }
    }

    const regularRows: WiseImportRow[] = rawRows
      .filter((r) => !pairedIds.has(r['TransferWise ID']))
      .map((r) => {
        const raw = parseFloat(r.Amount);
        const fees = Math.abs(parseFloat(r['Total fees'] || '0') || 0);
        const amount = Math.abs(raw) + fees;
        const kind = raw < 0 ? 'expense' : 'income';
        const merchant = r.Merchant || undefined;
        const description = r.Description || merchant || r['Payment Reference'] || '';

        return {
          idx: idx++,
          kind,
          date: parseIsoDate(r.Date),
          amount,
          currencyCode: r.Currency,
          description,
          merchant,
          externalRef: `wise:${r['TransferWise ID']}`,
          suggestedCategoryName: suggestCategory(merchant),
          alreadyImported: false,
          ...wisePaymentFields(kind, r),
        } as WiseImportRow;
      });

    const allRows = [...fxRows, ...regularRows].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
    );

    const allRefs = allRows.map((r) => r.externalRef);

    const [existingExpenses, existingIncomes, existingExchanges] = await Promise.all([
      runExternalRefLookup(() =>
        this.prisma.expense.findMany({
          where: { accountId, externalRef: { in: allRefs } },
          select: { externalRef: true },
        }),
      ),
      this.prisma.income.findMany({
        where: { accountId, externalRef: { in: allRefs } },
        select: { externalRef: true },
      }),
      this.prisma.currencyExchange.findMany({
        where: { accountId, externalRef: { in: allRefs } },
        select: { externalRef: true },
      }),
    ]);

    const seenRefs = new Set<string>([
      ...existingExpenses.map((e) => e.externalRef!),
      ...existingIncomes.map((e) => e.externalRef!),
      ...existingExchanges.map((e) => e.externalRef!),
    ]);

    for (const row of allRows) {
      if (seenRefs.has(row.externalRef)) {
        row.alreadyImported = true;
      }
    }

    const skipped = allRows.filter((r) => r.alreadyImported).length;
    const importable = allRows.length - skipped;

    return {
      totalRows: allRows.length,
      importable,
      skipped,
      rows: allRows,
    };
  }

  async commit(
    accountId: string,
    userId: string,
    dto: WiseImportCommitDto,
  ): Promise<WiseImportCommitResponse> {
    const rowsToImport = dto.rows.filter((r) => !r.alreadyImported);

    let createdExpenses = 0;
    let createdIncomes = 0;
    let createdExchanges = 0;
    let batchId!: string;
    const createdExpenseIds: string[] = [];

    const categoryCache = new Map<string, string | null>();
    const merchantRulesMap = await this.merchantRules.getRulesMap(accountId);

    await this.prisma.$transaction(async (tx) => {
      batchId = await this.importBatches.createBatch(tx, { accountId, userId, source: 'wise' });

      // `skipDuplicates`, not a caught P2002: a unique violation aborts the whole Postgres
      // transaction (25P02), so nothing after it could be written.
      for (const row of rowsToImport) {
        if (row.kind === 'expense') {
          // Apply user's learned rule first (higher priority than static hints)
          const normalizedMerchant = row.merchant?.trim().toLowerCase();
          const userRuleCategoryId = normalizedMerchant ? merchantRulesMap.get(normalizedMerchant) ?? null : null;

          let categoryId: string | null = userRuleCategoryId;
          if (!categoryId && row.suggestedCategoryName) {
            if (categoryCache.has(row.suggestedCategoryName)) {
              categoryId = categoryCache.get(row.suggestedCategoryName)!;
            } else {
              const cat = await tx.category.findFirst({
                where: { accountId, name: row.suggestedCategoryName, isArchived: false },
                select: { id: true },
              });
              categoryId = cat?.id ?? null;
              categoryCache.set(row.suggestedCategoryName, categoryId);
            }
          }

          const id = randomUUID();
          const { count } = await tx.expense.createMany({
            skipDuplicates: true,
            data: {
              id,
              accountId,
              userId,
              clientId: randomUUID(),
              amount: row.amount,
              currencyCode: row.currencyCode,
              description: row.description,
              merchant: row.merchant ?? null,
              date: new Date(row.date),
              source: 'import',
              externalRef: row.externalRef,
              importBatchId: batchId,
              paymentMethod: row.paymentMethod ?? null,
              paymentCard: row.paymentMethod === 'card' ? row.paymentCard ?? null : null,
              ...(categoryId ? { categoryId } : {}),
            },
          });
          if (count > 0) createdExpenseIds.push(id);
          createdExpenses += count;
        } else if (row.kind === 'income') {
          let categoryId: string | null = null;
          if (row.suggestedCategoryName) {
            if (categoryCache.has(row.suggestedCategoryName)) {
              categoryId = categoryCache.get(row.suggestedCategoryName)!;
            } else {
              const cat = await tx.category.findFirst({
                where: { accountId, name: row.suggestedCategoryName, isArchived: false },
                select: { id: true },
              });
              categoryId = cat?.id ?? null;
              categoryCache.set(row.suggestedCategoryName, categoryId);
            }
          }

          const { count } = await tx.income.createMany({
            skipDuplicates: true,
            data: {
              accountId,
              userId,
              clientId: randomUUID(),
              amount: row.amount,
              currencyCode: row.currencyCode,
              description: row.description,
              date: new Date(row.date),
              externalRef: row.externalRef,
              importBatchId: batchId,
              ...(categoryId ? { categoryId } : {}),
            },
          });
          createdIncomes += count;
        } else if (row.kind === 'fx') {
          const { count } = await tx.currencyExchange.createMany({
            skipDuplicates: true,
            data: {
              accountId,
              userId,
              clientId: randomUUID(),
              fromCurrency: row.fxFromCurrency!,
              toCurrency: row.fxToCurrency!,
              fromAmount: row.fxFromAmount!,
              toAmount: row.fxToAmount!,
              exchangeRate: row.fxRate!,
              date: new Date(row.date),
              externalRef: row.externalRef,
              importBatchId: batchId,
            },
          });
          createdExchanges += count;
        }
      }

      await this.importBatches.finalizeBatch(tx, batchId, createdExpenses + createdIncomes + createdExchanges);
    });

    // Fire-and-forget anomaly detection on the committed expenses.
    this.anomaly
      .checkExpenseBatch(accountId, userId, createdExpenseIds)
      .catch(logFireAndForget(this.logger, 'ImportWiseService.checkExpenseBatch'));
    if (createdExpenses + createdIncomes > 0) this.groupMirror?.afterPersonalWrite(accountId, userId);

    return { createdExpenses, createdIncomes, createdExchanges, batchId };
  }
}
