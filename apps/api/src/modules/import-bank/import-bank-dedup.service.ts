import { Injectable } from '@nestjs/common';
import { computeBalanceChecks, type StatementBalance } from './utils/statement-balance-check';
import { PrismaService } from '../../database/prisma.service';
import { currentViewerId, runExternalRefLookup } from '../../common/privacy/privacy-context';
import { convertedRows } from '../account-transfers/converted-rows.util';
import { expensePayee, DUP_DAY_MS } from '../anomaly/anomaly-helpers.util';
import { normalizeMerchantPL } from './merchants/merchants-pl';
import { pairFxRows } from './utils/fx-pairing';
import type { BankParser } from './parsers/parser.interface';
import type { BankImportPreviewResponse, ImportRow } from '@budget/shared-types';
import { buildExternalRef, disambiguateRepeatedRefs } from './utils/build-external-ref';

interface Slot {
  id?: string;
  /** 0 already checked (or an income), 1 confirmable, 2 cash or planned. */
  rank: number;
}

/** Whether a bank statement line can tick this expense. */
export function isConfirmable(e: {
  isPlanned?: boolean | null;
  isCleared?: boolean | null;
  paymentMethod?: string | null;
}): boolean {
  return !e.isPlanned && !e.isCleared && e.paymentMethod !== 'cash';
}

/**
 * Preview-shaping + dedup concern, split out of ImportBankService (ABA — see
 * "Expenses service split (ABA-368)" convention in CLAUDE.md). Owns stamping
 * externalRefs, pairing FX rows, and the two dedup passes (content-match +
 * possible-merge) that decide what a preview response looks like, plus the
 * pre-commit duplicate-removal pass that keeps the commit transaction from
 * ever hitting the `(account_id, external_ref)` unique constraint (ABA-313).
 */
/** Another member's private expense absorbs its statement line but is never offered for ticking. */
const isOthersPrivate = (e: { isPrivate?: boolean; userId?: string }) =>
  !!e.isPrivate && e.userId !== currentViewerId();

@Injectable()
export class ImportBankDedupService {
  constructor(private readonly prisma: PrismaService) {}

  /** Stamp externalRefs, pair FX rows, flag already-imported, shape response. */
  async buildPreviewResponse(
    accountId: string,
    parser: BankParser,
    parsedRows: ReturnType<BankParser['parse']>['rows'],
    parseErrors: number,
    fingerprint?: string,
    balances?: StatementBalance[],
  ): Promise<BankImportPreviewResponse> {
    const withRefs: ImportRow[] = parsedRows.map((r) => ({
      ...r,
      // The Polish brand map matches substrings ("Bernardino" holds "Dino").
      merchant: r.currencyCode === 'BRL' ? r.merchant : normalizeMerchantPL(r.merchant),
      externalRef: buildExternalRef(parser.id, r),
      alreadyImported: false,
    }));

    // An OFX file holds separate accounts: opposite rows in two currencies are
    // not an exchange, and pairing them would lose both.
    const paired = disambiguateRepeatedRefs(
      parser.id === 'ofx' ? withRefs : pairFxRows(withRefs, parser.id),
    );

    const refs = paired.map((r) => r.externalRef);
    const [exExp, exInc, exFx] = await Promise.all([
      runExternalRefLookup(() =>
        this.prisma.expense.findMany({
          where: { accountId, externalRef: { in: refs } },
          select: {
            externalRef: true, id: true, isDeleted: true, isPlanned: true, isCleared: true,
            paymentMethod: true, isPrivate: true, userId: true,
          },
        }),
      ),
      this.prisma.income.findMany({
        where: { accountId, externalRef: { in: refs } },
        select: { externalRef: true },
      }),
      this.prisma.currencyExchange.findMany({
        where: { accountId, externalRef: { in: refs } },
        select: { externalRef: true },
      }),
    ]);

    const seen = new Set([
      ...exExp.map((e) => e.externalRef!),
      ...exInc.map((e) => e.externalRef!),
      ...exFx.map((e) => e.externalRef!),
    ]);
    // Expenses an earlier import of this statement line created (soft-deleted ones confirm nothing).
    const byRef = new Map(
      exExp.filter((e) => e.isDeleted === false).map((e) => [e.externalRef!, e]),
    );
    for (const r of paired) {
      if (!seen.has(r.externalRef)) continue;
      r.alreadyImported = true;
      const own = r.kind === 'expense' ? byRef.get(r.externalRef) : undefined;
      if (own && !isOthersPrivate(own) && isConfirmable(own)) r.matchedExpenseId = own.id;
    }

    // Content-based dedup: flag rows that match an EXISTING transaction
    // (manual or any source) by date + signed amount + currency, so the same
    // operation isn't duplicated even when it has no externalRef. Greedy 1-to-1
    // so N existing rows only absorb N import rows; extras stay importable.
    await this.flagContentDuplicates(accountId, paired);

    // Tier 2 — suggest-merge: flag rows that match an existing account expense
    // under predicate Q (same payee + date ±1d, DIFFERENT currency). Only
    // non-alreadyImported expense rows are eligible. Does NOT touch importable/
    // skipped counts — possibleMerge rows still import as new by default.
    await this.flagPossibleMerges(accountId, paired);

    let balanceCheck: BankImportPreviewResponse['balanceCheck'];
    try {
      const checks = computeBalanceChecks(parsedRows, balances, {
        parseErrors,
        duplicateCount: paired.filter((r) => r.alreadyImported).length,
      });
      if (checks.length > 0) balanceCheck = checks;
    } catch {
      // optional extra, never fails the preview
    }

    return {
      status: 'parsed',
      detectedBankId: parser.id,
      totalRows: paired.length,
      importable: paired.filter((r) => !r.alreadyImported).length,
      skipped: paired.filter((r) => r.alreadyImported).length,
      parseErrors,
      rows: paired,
      headerFingerprint: fingerprint,
      ...(balanceCheck ? { balanceCheck } : {}),
    };
  }

  /** Which rows this account already holds by content, leaving the rows themselves untouched. */
  async findContentDuplicates(accountId: string, rows: ImportRow[]): Promise<Set<number>> {
    const copies = rows.map((r) => ({ ...r, alreadyImported: false, matchedExpenseId: undefined }));
    await this.flagContentDuplicates(accountId, copies);
    return new Set(copies.filter((r) => r.alreadyImported).map((r) => r.idx));
  }

  /**
   * Mark import rows that already exist in the account as `alreadyImported`,
   * matching on (date, signed-amount-in-cents, currency) against existing
   * Expense/Income regardless of source. Uses a queue per key so the match is
   * one-to-one: if the file has two identical rows but only one already
   * exists, only one is flagged and the other remains importable. FX rows are
   * excluded (they dedup by externalRef only).
   */
  private async flagContentDuplicates(accountId: string, rows: ImportRow[]): Promise<void> {
    const candidates = rows.filter((r) => r.kind !== 'fx');
    if (candidates.length === 0) return;

    const isoDates = [...new Set(candidates.map((r) => r.date))].filter(Boolean).sort();
    if (isoDates.length === 0) return;

    const dateFilter = { in: isoDates.map((d) => new Date(d)) };
    // isDeleted: false is load-bearing, and it is why this differs from the
    // externalRef queries above, which must NOT filter it. Rolling back an
    // import sets { isDeleted: true, externalRef: null }: the null ref is
    // deliberate, so layer 1 stops matching and the file can be imported again.
    // Without this filter layer 2 resurrects those rows and flags nearly every
    // row of the re-imported file as already-imported, defeating the rollback.
    // The externalRef queries are the opposite case — @@unique([accountId,
    // externalRef]) covers soft-deleted rows too, so they have to keep seeing
    // them or the insert violates the constraint and poisons the transaction
    // (ABA-313). Same for flagPossibleMerges, which already filters this.
    // An entry converted into a transfer is still recorded (by the transfer), so it keeps
    // absorbing its statement line.
    const transfers = await this.prisma.accountTransfer.findMany({
      where: { isDeleted: false, OR: [{ fromAccountId: accountId }, { toAccountId: accountId }] },
      select: { supersededRows: true },
    });
    const converted = transfers.flatMap((t) => convertedRows(t).map((r) => r.id));
    const recorded = converted.length
      ? { OR: [{ isDeleted: false }, { id: { in: converted } }] }
      : { isDeleted: false };

    const [exps, incs] = await Promise.all([
      this.prisma.expense.findMany({
        where: { accountId, ...recorded, date: dateFilter },
        select: {
          id: true, date: true, amount: true, currencyCode: true, isPlanned: true,
          isCleared: true, paymentMethod: true, isPrivate: true, userId: true, isDeleted: true,
        },
      }),
      this.prisma.income.findMany({
        where: { accountId, ...recorded, date: dateFilter },
        select: { date: true, amount: true, currencyCode: true },
      }),
    ]);

    const keyOf = (isoDate: string, signedCents: number, currency: string) =>
      `${isoDate}|${signedCents}|${currency}`;
    const toIso = (d: Date) => new Date(d).toISOString().slice(0, 10);
    const cents = (amount: number, sign: number) => Math.round(sign * Number(amount) * 100);

    // Existing transactions available to absorb a duplicate, per key. Order
    // matters only for which expense gets ticked: an already-checked one takes a
    // line first (so one bank line never confirms a second entry), a cash or
    // planned one last (the bank cannot confirm it).
    const slots = new Map<string, Slot[]>();
    const add = (k: string, slot: Slot) => {
      const list = slots.get(k);
      if (list) list.push(slot);
      else slots.set(k, [slot]);
    };
    for (const e of exps) {
      add(keyOf(toIso(e.date), cents(e.amount as unknown as number, -1), e.currencyCode), {
        id: e.id,
        // A converted (hidden) entry is never offered for ticking.
        rank: e.isCleared || e.isDeleted ? 0 : isConfirmable(e) && !isOthersPrivate(e) ? 1 : 2,
      });
    }
    for (const i of incs) {
      add(keyOf(toIso(i.date), cents(i.amount as unknown as number, 1), i.currencyCode), { rank: 0 });
    }
    for (const list of slots.values()) list.sort((a, b) => a.rank - b.rank);

    const rowKey = (r: ImportRow) =>
      keyOf(r.date, cents(r.amount, r.kind === 'expense' ? -1 : 1), r.currencyCode);

    // Rows already flagged via externalRef correspond to an existing row, so
    // consume their slot first to avoid double-counting against content dups.
    for (const r of candidates) {
      if (!r.alreadyImported) continue;
      const list = slots.get(rowKey(r));
      if (!list?.length) continue;
      const own = r.matchedExpenseId ? list.findIndex((s) => s.id === r.matchedExpenseId) : -1;
      list.splice(Math.max(own, 0), 1);
    }

    // Greedily flag remaining rows that still have an existing match available.
    for (const r of candidates) {
      if (r.alreadyImported) continue;
      const slot = slots.get(rowKey(r))?.shift();
      if (!slot) continue;
      r.alreadyImported = true;
      if (slot.rank === 1) r.matchedExpenseId = slot.id;
    }
  }

  /**
   * Tier 2 — predicate Q suggest-merge pass.
   * For each NON-alreadyImported expense row, query existing account expenses
   * that match on payee + date ±1d + DIFFERENT currency. Sets possibleMerge:true
   * and mergeCandidateIds on matching rows. Does NOT change alreadyImported,
   * importable, or skipped counts — the row still imports as new by default.
   * P and Q are mutually exclusive (same vs different currency), so a row
   * that content-deduped under P cannot also Q-match the same expense.
   */
  private async flagPossibleMerges(accountId: string, rows: ImportRow[]): Promise<void> {
    const eligible = rows.filter((r) => !r.alreadyImported && r.kind === 'expense');
    if (eligible.length === 0) return;

    const isoDates = [...new Set(eligible.map((r) => r.date))].filter(Boolean).sort();
    if (isoDates.length === 0) return;

    // Build a date window spanning all eligible rows' ±1 day.
    const allMs = isoDates.map((d) => new Date(d).getTime());
    const minDate = new Date(Math.min(...allMs) - DUP_DAY_MS);
    const maxDate = new Date(Math.max(...allMs) + DUP_DAY_MS);

    const existing = await this.prisma.expense.findMany({
      where: { accountId, isDeleted: false, date: { gte: minDate, lte: maxDate } },
      select: { id: true, date: true, merchant: true, description: true, currencyCode: true },
    });

    for (const r of eligible) {
      const label = expensePayee({ merchant: r.merchant, description: r.description });
      if (!label) continue;

      const rowDateMs = new Date(r.date).getTime();
      const matches = existing.filter(
        (e) =>
          expensePayee({ merchant: e.merchant, description: e.description }) === label &&
          e.currencyCode !== r.currencyCode && // Q: currencies DIFFER
          Math.abs(new Date(e.date).getTime() - rowDateMs) <= DUP_DAY_MS,
      );

      if (matches.length > 0) {
        r.possibleMerge = true;
        r.mergeCandidateIds = matches.map((m) => m.id);
      }
    }
  }

  /**
   * Remove rows whose externalRef already exists in this account (expense /
   * income / currency exchange) or repeats earlier in the same batch, so the
   * unique `(account_id, external_ref)` constraint can't fire inside the commit
   * transaction (which Postgres would otherwise abort wholesale — ABA-313). Rows
   * without an externalRef are always kept (nothing to collide on).
   */
  async dropDuplicateRows<T extends { externalRef?: string | null }>(
    accountId: string,
    rows: T[],
  ): Promise<T[]> {
    const refs = Array.from(
      new Set(rows.map((r) => r.externalRef).filter((r): r is string => !!r)),
    );
    const existing = new Set<string>();
    if (refs.length) {
      const [exExp, exInc, exFx] = await Promise.all([
        runExternalRefLookup(() =>
          this.prisma.expense.findMany({ where: { accountId, externalRef: { in: refs } }, select: { externalRef: true } }),
        ),
        this.prisma.income.findMany({ where: { accountId, externalRef: { in: refs } }, select: { externalRef: true } }),
        this.prisma.currencyExchange.findMany({ where: { accountId, externalRef: { in: refs } }, select: { externalRef: true } }),
      ]);
      for (const e of [...exExp, ...exInc, ...exFx]) {
        if (e.externalRef) existing.add(e.externalRef);
      }
    }
    const seen = new Set<string>();
    const out: T[] = [];
    for (const row of rows) {
      const ref = row.externalRef;
      if (ref) {
        if (existing.has(ref) || seen.has(ref)) continue;
        seen.add(ref);
      }
      out.push(row);
    }
    return out;
  }
}
