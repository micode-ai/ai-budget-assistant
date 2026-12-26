import { LIVE_ACCOUNT } from '../../common/utils/account-state';
import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../database/prisma.service';
import type { ImportRow, OwnTransferSuggestion, OwnTransferPairDto } from '@budget/shared-types';
import {
  TRANSFER_PAIR_WINDOW_DAYS,
  isCounterpart,
  matchOwnTransfers,
  toCents,
  type MatcherCandidate,
} from './own-transfer-matcher.util';

const DAY_MS = 24 * 60 * 60 * 1000;

type Tx = Parameters<Parameters<PrismaService['$transaction']>[0]>[0];

export interface AppliedPairs {
  /** Row idx values that became a transfer and must NOT be inserted as expense/income. */
  consumedRowIdx: Set<number>;
  created: number;
  skipped: number;
}

/**
 * Own-account transfer pairing for bank imports. Compares previewed rows with
 * already-saved IMPORTED rows in the user's other accounts, and on an explicit
 * accept turns the pair into one `AccountTransfer`. Contract:
 * docs/contracts/import-own-account-transfer-pairing.md
 */
@Injectable()
export class OwnTransferPairingService {
  constructor(private readonly prisma: PrismaService) {}

  /** Non-viewer memberships in accounts OTHER than `accountId`, with names. */
  private async otherAccounts(accountId: string, userId: string) {
    const memberships = await this.prisma.accountMember.findMany({
      where: { userId, role: { not: 'viewer' }, accountId: { not: accountId }, account: LIVE_ACCOUNT },
      select: { accountId: true, account: { select: { name: true } } },
    });
    return new Map(memberships.map((m) => [m.accountId, m.account.name]));
  }

  private async isNonViewerMember(accountId: string, userId: string): Promise<boolean> {
    const m = await this.prisma.accountMember.findUnique({
      where: { accountId_userId: { accountId, userId } },
      select: { role: true },
    });
    return !!m && m.role !== 'viewer';
  }

  private async loadCandidates(
    accounts: Map<string, string>,
    rows: Pick<ImportRow, 'date' | 'amount' | 'currencyCode'>[],
    ids?: string[],
  ): Promise<MatcherCandidate[]> {
    if (accounts.size === 0 || rows.length === 0) return [];
    const times = rows.map((r) => new Date(r.date).getTime()).filter((n) => !Number.isNaN(n));
    if (times.length === 0) return [];
    const margin = TRANSFER_PAIR_WINDOW_DAYS * DAY_MS;
    const where = {
      accountId: { in: [...accounts.keys()] },
      isDeleted: false,
      isDebt: false,
      isSplitReceivable: false,
      importBatchId: { not: null },
      amount: { in: [...new Set(rows.map((r) => Number(r.amount)))] },
      currencyCode: { in: [...new Set(rows.map((r) => r.currencyCode))] },
      date: { gte: new Date(Math.min(...times) - margin), lte: new Date(Math.max(...times) + margin) },
      ...(ids ? { id: { in: ids } } : {}),
    };
    const select = {
      id: true,
      accountId: true,
      date: true,
      amount: true,
      currencyCode: true,
      description: true,
    } as const;
    const [exps, incs] = await Promise.all([
      this.prisma.expense.findMany({ where, select }),
      this.prisma.income.findMany({ where, select }),
    ]);
    const toCand =
      (kind: 'expense' | 'income') =>
      (r: (typeof exps)[number]): MatcherCandidate => ({
        id: r.id,
        kind,
        accountId: r.accountId,
        accountName: accounts.get(r.accountId) ?? '',
        date: r.date,
        amount: Number(r.amount),
        currencyCode: r.currencyCode,
        description: r.description,
      });
    return [...exps.map(toCand('expense')), ...incs.map(toCand('income'))];
  }

  async findSuggestions(
    accountId: string,
    userId: string,
    rows: ImportRow[],
  ): Promise<OwnTransferSuggestion[]> {
    const eligible = rows.filter(
      (r) => !r.alreadyImported && (r.kind === 'expense' || r.kind === 'income') && r.amount > 0,
    );
    if (eligible.length === 0) return [];
    // A viewer can preview but never commit, so offering a pair would be a dead end.
    if (!(await this.isNonViewerMember(accountId, userId))) return [];
    const accounts = await this.otherAccounts(accountId, userId);
    const candidates = await this.loadCandidates(accounts, eligible);
    return matchOwnTransfers(eligible, candidates);
  }

  /** Candidates for the commit's pairs, loaded BEFORE the transaction opens. */
  async loadForCommit(
    accountId: string,
    userId: string,
    rows: ImportRow[],
    pairs: OwnTransferPairDto[] | undefined,
  ): Promise<MatcherCandidate[]> {
    if (!pairs?.length) return [];
    const byIdx = new Map(rows.map((r) => [r.idx, r]));
    const pairedRows = pairs.map((p) => byIdx.get(p.rowIdx)).filter((r): r is ImportRow => !!r);
    const accounts = await this.otherAccounts(accountId, userId);
    return this.loadCandidates(accounts, pairedRows, pairs.map((p) => p.counterpartId));
  }

  /**
   * Turn the accepted pairs into transfers inside the commit transaction.
   * Every pair is re-validated here (the client's say-so is not trusted) and an
   * invalid one is skipped so its row imports as an ordinary expense/income.
   * Rows in `consumedRowIdx` must be dropped from the insert list.
   */
  async applyPairs(
    tx: Tx,
    ctx: { accountId: string; userId: string; batchId: string },
    rows: ImportRow[],
    pairs: OwnTransferPairDto[] | undefined,
    preloaded: MatcherCandidate[],
  ): Promise<AppliedPairs> {
    const result: AppliedPairs = { consumedRowIdx: new Set(), created: 0, skipped: 0 };
    if (!pairs?.length) return result;

    const byIdx = new Map(rows.map((r) => [r.idx, r]));
    const byId = new Map(preloaded.map((c) => [c.id, c]));
    const usedCands = new Set<string>();

    for (const pair of pairs) {
      const row = byIdx.get(pair.rowIdx);
      const cand = byId.get(pair.counterpartId);
      if (
        !row ||
        !cand ||
        result.consumedRowIdx.has(row.idx) ||
        usedCands.has(cand.id) ||
        !isCounterpart(row, cand)
      ) {
        result.skipped++;
        continue;
      }
      // The row is the outgoing side when it is an expense.
      const out = row.kind === 'expense';
      const amount = toCents(row.amount) / 100;

      await tx.accountTransfer.create({
        data: {
          userId: ctx.userId,
          clientId: randomUUID(),
          fromAccountId: out ? ctx.accountId : cand.accountId,
          fromCurrency: row.currencyCode,
          fromAmount: amount,
          toAccountId: out ? cand.accountId : ctx.accountId,
          toCurrency: row.currencyCode,
          toAmount: amount,
          exchangeRate: 1,
          date: out ? new Date(row.date) : cand.date,
          notes: row.description?.slice(0, 500) || undefined,
          countAsIncome: false,
          importBatchId: ctx.batchId,
          supersededRows: [{ kind: cand.kind, id: cand.id }],
        },
      });
      // externalRef stays: the statement the counterpart came from must keep
      // reading as already imported, or re-importing it resurrects the row.
      const delegate = cand.kind === 'expense' ? tx.expense : tx.income;
      await (delegate as any).update({
        where: { id: cand.id },
        data: { isDeleted: true, syncVersion: { increment: 1 } },
      });
      usedCands.add(cand.id);
      result.consumedRowIdx.add(row.idx);
      result.created++;
    }
    return result;
  }
}
