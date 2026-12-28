import type { ConvertRowKind, Expense, Income } from '@budget/shared-types';
import { api } from '@/services/api';
import { setConvertedExpenseDeleted } from '@/db/expenseRepository';
import { setConvertedIncomeDeleted } from '@/db/incomeRepository';
import { softDeleteTransfer } from '@/db/accountTransferRepository';
import { useExpenseStore } from '@/stores/expenseStore';
import { useIncomeStore } from '@/stores/incomeStore';
import { useWalletStore } from '@/stores/walletStore';
import { useAccountStore } from '@/stores/accountStore';
import { canMoveExpenseRow } from '@/features/groups/groupBudgetMirror';
import { isHiddenExpense } from '@/features/expenses/privateExpense';

export type ConvertibleRow =
  | { kind: 'expense'; row: Expense }
  | { kind: 'income'; row: Income };

/**
 * Whether the action is offered at all. Only what the local row can tell; the server's preview
 * refuses the rest (splits, linked records) and the dialog says why.
 */
export function canConvertToTransfer(target: ConvertibleRow, viewerId: string | undefined): boolean {
  const { row } = target;
  if (row.isDebt || row.isDebtRepayment || row.encryptedPayload) return false;
  if (target.kind === 'income') {
    return !target.row.refundOfExpenseId && !target.row.childBenefitChildId;
  }
  const e = target.row;
  return (
    !e.isPlanned && !e.isRecurring && !e.isSplitReceivable &&
    canMoveExpenseRow(e) && !isHiddenExpense(e, viewerId)
  );
}

/** Accounts that can be the other side. */
export function convertTargets<T extends { id: string; myRole: string; archivedAt?: unknown }>(
  accounts: T[],
  currentAccountId: string | null,
): T[] {
  return accounts.filter((a) => a.id !== currentAccountId && a.myRole !== 'viewer' && !a.archivedAt);
}

export interface ConvertChoice {
  /** Stable across retries of one choice, so a lost response cannot convert twice. */
  localId: string;
  otherAccountId: string;
  otherCurrency?: string;
  otherAmount?: number;
  counterpartId?: string;
}

/** Undoes one conversion; resolves once the local copy matches the server again. */
export type UndoConversion = () => Promise<void>;

/**
 * Server first (it is the only place this can be atomic), then the local mirror: the entries
 * leave the lists and the new transfer arrives with the wallet pull.
 */
export async function convertToTransfer(
  target: ConvertibleRow,
  choice: ConvertChoice,
): Promise<UndoConversion> {
  const accountId = useAccountStore.getState().currentAccountId;
  const { row } = target;
  const { localId } = choice;
  const transfer = await api.convertToTransfer({
    kind: target.kind,
    rowId: row.id,
    ...choice,
  });

  const otherKind: ConvertRowKind = target.kind === 'expense' ? 'income' : 'expense';
  const changed: Array<[ConvertRowKind, string]> = [[target.kind, row.id]];
  if (choice.counterpartId) changed.push([otherKind, choice.counterpartId]);

  if (target.kind === 'expense') {
    useExpenseStore.setState((s) => ({ expenses: s.expenses.filter((e) => e.id !== row.id) }));
  } else {
    useIncomeStore.setState((s) => ({ incomes: s.incomes.filter((i) => i.id !== row.id) }));
  }
  await mirror(changed, true);
  await useWalletStore.getState().loadWallet();

  return async () => {
    // The request travels under the current account, which must be a party to the transfer.
    await api.undoTransferConversion(transfer.id);
    await mirror(changed, false);
    await softDeleteTransfer(localId, new Date()).catch(warn);
    useWalletStore.setState((s) => ({ transfers: s.transfers.filter((t) => t.id !== localId) }));
    if (useAccountStore.getState().currentAccountId === accountId) {
      if (target.kind === 'expense') {
        const e = target.row;
        useExpenseStore.setState((s) => ({ expenses: [e, ...s.expenses.filter((x) => x.id !== e.id)] }));
      } else {
        const i = target.row;
        useIncomeStore.setState((s) => ({ incomes: [i, ...s.incomes.filter((x) => x.id !== i.id)] }));
      }
    }
    await useWalletStore.getState().loadWallet();
  };
}

async function mirror(rows: Array<[ConvertRowKind, string]>, isDeleted: boolean): Promise<void> {
  for (const [kind, id] of rows) {
    const write = kind === 'expense' ? setConvertedExpenseDeleted : setConvertedIncomeDeleted;
    // The server already holds the change; a failed local write is repaired by the next pull.
    await write(id, isDeleted).catch(warn);
  }
}

function warn(e: unknown) {
  console.warn('[convertToTransfer] local mirror failed:', e);
}
