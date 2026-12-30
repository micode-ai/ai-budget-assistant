import type { RowSyncState } from '@/stores/pullProtection';
import { executeSql } from './client';
import type { Income, Currency, SyncStatus } from '@budget/shared-types';

interface IncomeRow {
  id: string;
  local_id: string;
  server_id: string | null;
  user_id: string;
  account_id: string;
  amount: number;
  currency_code: string;
  description: string | null;
  notes: string | null;
  category_id: string | null;
  date: number;
  source: string;
  is_debt: number;
  is_debt_repayment: number;
  debt_contact_name: string | null;
  debt_due_date: number | null;
  related_debt_expense_id: string | null;
  created_by_user_name: string | null;
  created_by_app_id?: string | null;
  created_by_app_name?: string | null;
  created_at: number;
  updated_at: number;
  is_deleted: number;
  sync_status: string;
  sync_version: number;
  is_split_receivable: number | null;
  /** Child costs: 800+ mark (local child id). */
  child_benefit_child_id?: string | null;
}

function rowToIncome(row: IncomeRow): Income {
  return {
    id: row.id,
    localId: row.local_id,
    serverId: row.server_id ?? undefined,
    userId: row.user_id,
    accountId: row.account_id,
    amount: row.amount,
    currencyCode: row.currency_code as Currency,
    description: row.description ?? undefined,
    notes: row.notes ?? undefined,
    categoryId: row.category_id ?? undefined,
    date: new Date(row.date),
    source: (row.source ?? 'manual') as Income['source'],
    isDebt: row.is_debt === 1,
    isDebtRepayment: row.is_debt_repayment === 1,
    debtContactName: row.debt_contact_name ?? undefined,
    debtDueDate: row.debt_due_date ? new Date(row.debt_due_date) : undefined,
    relatedDebtExpenseId: row.related_debt_expense_id ?? undefined,
    createdByUserName: row.created_by_user_name ?? null,
    createdByApp:
      row.created_by_app_id && row.created_by_app_name
        ? { id: row.created_by_app_id, name: row.created_by_app_name }
        : null,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
    isDeleted: row.is_deleted === 1,
    syncStatus: row.sync_status as SyncStatus,
    syncVersion: row.sync_version,
    isSplitReceivable: row.is_split_receivable === 1,
    childBenefitChildId: row.child_benefit_child_id ?? null,
  };
}

function incomeToParams(income: Income): (string | number | null)[] {
  return [
    income.id,
    income.localId,
    income.serverId ?? null,
    income.userId,
    income.accountId,
    income.amount,
    income.currencyCode,
    income.description ?? null,
    income.notes ?? null,
    income.categoryId ?? null,
    income.date.getTime(),
    income.source ?? 'manual',
    income.isDebt ? 1 : 0,
    income.isDebtRepayment ? 1 : 0,
    income.debtContactName ?? null,
    income.debtDueDate ? income.debtDueDate.getTime() : null,
    income.relatedDebtExpenseId ?? null,
    income.createdByUserName ?? null,
    income.createdAt.getTime(),
    income.updatedAt.getTime(),
    income.isDeleted ? 1 : 0,
    income.syncStatus,
    income.syncVersion,
    income.isSplitReceivable ? 1 : 0,
    income.createdByApp?.id ?? null,
    income.createdByApp?.name ?? null,
  ];
}

export async function loadAllIncomes(accountId?: string): Promise<Income[]> {
  if (accountId) {
    const rows = await executeSql<IncomeRow>(
      'SELECT * FROM incomes WHERE is_deleted = 0 AND account_id = ? ORDER BY date DESC',
      [accountId],
    );
    return rows.map(rowToIncome);
  }
  const rows = await executeSql<IncomeRow>(
    'SELECT * FROM incomes WHERE is_deleted = 0 ORDER BY date DESC',
  );
  return rows.map(rowToIncome);
}

export async function insertIncome(income: Income): Promise<void> {
  await executeSql(
    `INSERT INTO incomes (
      id, local_id, server_id, user_id, account_id, amount, currency_code,
      description, notes, category_id, date, source,
      is_debt, is_debt_repayment, debt_contact_name, debt_due_date, related_debt_expense_id,
      created_by_user_name,
      created_at, updated_at,
      is_deleted, sync_status, sync_version, is_split_receivable,
      created_by_app_id, created_by_app_name
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    incomeToParams(income),
  );
}

export async function upsertIncome(income: Income): Promise<void> {
  await executeSql(
    `INSERT INTO incomes (
      id, local_id, server_id, user_id, account_id, amount, currency_code,
      description, notes, category_id, date, source,
      is_debt, is_debt_repayment, debt_contact_name, debt_due_date, related_debt_expense_id,
      created_by_user_name,
      created_at, updated_at,
      is_deleted, sync_status, sync_version, is_split_receivable,
      created_by_app_id, created_by_app_name
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      local_id = excluded.local_id,
      server_id = excluded.server_id,
      user_id = excluded.user_id,
      account_id = excluded.account_id,
      amount = excluded.amount,
      currency_code = excluded.currency_code,
      description = excluded.description,
      notes = excluded.notes,
      category_id = COALESCE(excluded.category_id, category_id),
      date = excluded.date,
      source = excluded.source,
      is_debt = excluded.is_debt,
      is_debt_repayment = excluded.is_debt_repayment,
      debt_contact_name = excluded.debt_contact_name,
      debt_due_date = excluded.debt_due_date,
      related_debt_expense_id = excluded.related_debt_expense_id,
      created_by_user_name = COALESCE(excluded.created_by_user_name, created_by_user_name),
      created_at = excluded.created_at,
      updated_at = excluded.updated_at,
      is_deleted = excluded.is_deleted,
      sync_status = excluded.sync_status,
      sync_version = excluded.sync_version,
      is_split_receivable = excluded.is_split_receivable,
      created_by_app_id = COALESCE(excluded.created_by_app_id, created_by_app_id),
      created_by_app_name = COALESCE(excluded.created_by_app_name, created_by_app_name)`,
    incomeToParams(income),
  );
}

export async function updateIncomeInDb(
  id: string,
  updates: Partial<Income>,
  updatedAt: Date,
  syncStatus: string,
): Promise<void> {
  const setClauses: string[] = [];
  const params: (string | number | null)[] = [];

  if (updates.amount !== undefined) {
    setClauses.push('amount = ?');
    params.push(updates.amount);
  }
  if (updates.description !== undefined) {
    setClauses.push('description = ?');
    params.push(updates.description ?? null);
  }
  if (updates.notes !== undefined) {
    setClauses.push('notes = ?');
    params.push(updates.notes ?? null);
  }
  if (updates.categoryId !== undefined) {
    setClauses.push('category_id = ?');
    params.push(updates.categoryId ?? null);
  }
  if (updates.currencyCode !== undefined) {
    setClauses.push('currency_code = ?');
    params.push(updates.currencyCode);
  }
  if (updates.date !== undefined) {
    setClauses.push('date = ?');
    params.push(updates.date instanceof Date ? updates.date.getTime() : updates.date);
  }
  if (updates.isDebt !== undefined) {
    setClauses.push('is_debt = ?');
    params.push(updates.isDebt ? 1 : 0);
  }
  if (updates.isDebtRepayment !== undefined) {
    setClauses.push('is_debt_repayment = ?');
    params.push(updates.isDebtRepayment ? 1 : 0);
  }
  if (updates.debtContactName !== undefined) {
    setClauses.push('debt_contact_name = ?');
    params.push(updates.debtContactName ?? null);
  }
  if (updates.debtDueDate !== undefined) {
    setClauses.push('debt_due_date = ?');
    params.push(updates.debtDueDate instanceof Date ? updates.debtDueDate.getTime() : (updates.debtDueDate ?? null));
  }
  if (updates.relatedDebtExpenseId !== undefined) {
    setClauses.push('related_debt_expense_id = ?');
    params.push(updates.relatedDebtExpenseId ?? null);
  }
  if (updates.isSplitReceivable !== undefined) {
    setClauses.push('is_split_receivable = ?');
    params.push(updates.isSplitReceivable ? 1 : 0);
  }
  // Child costs (800+): undefined leaves the mark alone, null clears it.
  if (updates.childBenefitChildId !== undefined) {
    setClauses.push('child_benefit_child_id = ?');
    params.push(updates.childBenefitChildId ?? null);
  }

  setClauses.push('updated_at = ?');
  params.push(updatedAt.getTime());
  setClauses.push('sync_status = ?');
  params.push(syncStatus);

  params.push(id);

  await executeSql(
    // Never a deleted row: a late answer to its push would mark the pending delete as sent (ABA-1102).
    `UPDATE incomes SET ${setClauses.join(', ')} WHERE id = ? AND is_deleted = 0`,
    params,
  );
}

/**
 * Re-homes a locally-cached income to another account after the server has already
 * moved it (a transfer's receiving account was changed). Mirrors
 * moveExpenseAccountInDb: server-authoritative, so the row is marked `synced` and no
 * push is queued. Without this the money keeps counting towards the OLD account's
 * balance until that account's next income pull tombstones it — which is exactly
 * what "the balance didn't change and no income appeared" looks like.
 */
export async function moveIncomeAccountInDb(
  id: string,
  targetAccountId: string,
): Promise<void> {
  await executeSql(
    'UPDATE incomes SET account_id = ?, sync_status = ? WHERE id = ?',
    [targetAccountId, 'synced', id],
  );
}

/**
 * A soft delete is `pending` until the server has it: `syncPendingIncomeDeletes`
 * resends it (ABA-754). Pass `synced` only when the server already holds the
 * delete — a row a pull found gone, or a transfer's linked income, which the
 * server deletes together with the transfer.
 */
export async function softDeleteIncomeInDb(
  id: string,
  updatedAt: Date,
  syncStatus: 'pending' | 'synced' = 'pending',
): Promise<void> {
  await executeSql(
    'UPDATE incomes SET is_deleted = 1, updated_at = ?, sync_status = ? WHERE id = ?',
    [updatedAt.getTime(), syncStatus, id],
  );
}

/** Every live income not sent yet, of any account. `before` leaves out a row whose first push may still be in flight. */
export async function loadUnsentIncomes(before: number, retryRefused = false): Promise<Income[]> {
  const statuses = retryRefused ? "'pending', 'error'" : "'pending'";
  const rows = await executeSql<IncomeRow>(
    `SELECT * FROM incomes WHERE is_deleted = 0 AND sync_status IN (${statuses}) AND updated_at < ? ORDER BY updated_at`,
    [before],
  );
  return rows.map(rowToIncome);
}

/**
 * Ids of this account's income deletes the server has not acknowledged yet
 * (ABA-754), newest first. `limit` bounds one resend pass: before ABA-754 no
 * income delete was ever marked synced.
 */
export async function loadPendingIncomeDeleteIds(accountId: string, limit?: number): Promise<string[]> {
  const rows = await executeSql<{ id: string }>(
    "SELECT id FROM incomes WHERE is_deleted = 1 AND sync_status = 'pending' AND account_id = ? ORDER BY updated_at DESC" +
      (limit ? ' LIMIT ?' : ''),
    limit ? [accountId, limit] : [accountId],
  );
  return rows.map((r) => r.id);
}

/** Sync marker of every row of the account, deleted ones included — what a pull may overwrite (`pullProtection.ts`). */
export async function loadIncomeSyncState(accountId: string): Promise<RowSyncState[]> {
  const rows = await executeSql<{ id: string; sync_status: string; updated_at: number }>(
    'SELECT id, sync_status, updated_at FROM incomes WHERE account_id = ?',
    [accountId],
  );
  return rows.map((r) => ({ id: r.id, syncStatus: r.sync_status, updatedAt: Number(r.updated_at) }));
}

/** The server holds this delete: stop resending it. */
export async function markIncomeDeleteSynced(id: string): Promise<void> {
  await executeSql("UPDATE incomes SET sync_status = 'synced' WHERE id = ? AND is_deleted = 1", [id]);
}

export async function clearAllIncomes(): Promise<void> {
  await executeSql('DELETE FROM incomes', []);
}

export async function loadDebtIncomes(accountId: string): Promise<Income[]> {
  const rows = await executeSql<IncomeRow>(
    'SELECT * FROM incomes WHERE is_deleted = 0 AND account_id = ? AND is_debt = 1 ORDER BY date DESC',
    [accountId],
  );
  return rows.map(rowToIncome);
}

export async function loadRepaymentIncomesForExpense(expenseId: string): Promise<Income[]> {
  const rows = await executeSql<IncomeRow>(
    'SELECT * FROM incomes WHERE is_deleted = 0 AND is_debt_repayment = 1 AND related_debt_expense_id = ? ORDER BY date ASC',
    [expenseId],
  );
  return rows.map(rowToIncome);
}

/**
 * Child costs: mark (or unmark with `null`) an income as the 800+ benefit for a
 * child (local child id). Kept out of `upsertIncome`'s column list so a pull
 * re-upserting the income never clears a mark made on this device.
 */
export async function setIncomeChildBenefit(incomeId: string, childId: string | null): Promise<void> {
  await executeSql('UPDATE incomes SET child_benefit_child_id = ? WHERE id = ?', [childId, incomeId]);
}

/**
 * Mirrors a conversion to a transfer (or its undo), which the server has already applied: marked
 * `synced`, so nothing is pushed. `id` may be the local or the server id.
 */
export async function setConvertedIncomeDeleted(id: string, isDeleted: boolean): Promise<void> {
  await executeSql(
    "UPDATE incomes SET is_deleted = ?, updated_at = ?, sync_status = 'synced' WHERE (id = ? OR server_id = ?) AND sync_status = 'synced'",
    [isDeleted ? 1 : 0, Date.now(), id, id],
  );
}
