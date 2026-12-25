import type { BankImportCommitDto, BankImportCommitResponse, ImportRow } from '@budget/shared-types';
import { api } from '@/services/api';
import type { AccountShare } from './accountSplit';

export interface SplitCommitResult {
  /** The current account's own result: transfers, checked entries and the report belong to it. */
  current: BankImportCommitResponse;
  /** Everything created, over all accounts. */
  createdExpenses: number;
  createdIncomes: number;
  createdExchanges: number;
  /** The other accounts that received rows, with how many. */
  others: { name: string; count: number }[];
}

/**
 * One ordinary commit per account, the current one first. They are separate requests, so
 * `onCommitted` reports each finished one: if a later one fails, a retry sends only the rest.
 */
export async function commitSplitImport(
  payload: Omit<BankImportCommitDto, 'rows' | 'importGroupId'>,
  shares: readonly AccountShare[],
  currentAccountId: string | undefined,
  groupId: string,
  onCommitted: (rows: ImportRow[]) => void,
): Promise<SplitCommitResult> {
  const own = shares.find((s) => s.accountId === currentAccountId);
  const others = shares.filter((s) => s !== own);
  const group = others.length > 0 ? { importGroupId: groupId } : {};

  const current = await api.importBankCommit({ ...payload, ...group, rows: own?.rows ?? [] });
  onCommitted(own?.rows ?? []);
  const result: SplitCommitResult = {
    current,
    createdExpenses: current.createdExpenses,
    createdIncomes: current.createdIncomes,
    createdExchanges: current.createdExchanges,
    others: [],
  };
  for (const share of others) {
    const res = await api.importBankCommit(
      {
        ...group,
        rows: share.rows,
        ...(payload.bankId ? { bankId: payload.bankId } : {}),
        ...(payload.markCleared ? { markCleared: true } : {}),
      },
      share.accountId,
    );
    onCommitted(share.rows);
    result.createdExpenses += res.createdExpenses;
    result.createdIncomes += res.createdIncomes;
    result.createdExchanges += res.createdExchanges;
    result.others.push({ name: share.name, count: res.createdExpenses + res.createdIncomes });
  }
  return result;
}
