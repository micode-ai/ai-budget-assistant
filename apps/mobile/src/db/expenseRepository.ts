import type { RowSyncState } from '@/stores/pullProtection';
import { executeSql } from './client';
import type { Expense, Currency, SyncStatus, ExpenseSource, RecurringPeriod } from '@budget/shared-types';

interface ExpenseRow {
  id: string;
  local_id: string;
  server_id: string | null;
  user_id: string;
  account_id: string;
  amount: number;
  discount_amount: number | null;
  deposit_amount: number | null;
  tip_amount: number | null;
  currency_code: string;
  description: string | null;
  notes: string | null;
  merchant: string | null;
  category_id: string | null;
  date: number;
  time: string | null;
  location_lat: number | null;
  location_lng: number | null;
  location_name: string | null;
  receipt_url: string | null;
  is_recurring: number;
  recurring_id: string | null;
  recurring_period: string | null;
  recurring_ends_on: string | null;
  source: string;
  external_ref: string | null;
  is_debt: number;
  is_debt_repayment: number;
  is_planned: number;
  is_split_receivable: number;
  debt_contact_name: string | null;
  debt_due_date: number | null;
  related_debt_income_id: string | null;
  created_by_user_name: string | null;
  created_by_app_id: string | null;
  created_by_app_name: string | null;
  paid_by_user_id: string | null;
  user_subscription_id?: string | null;
  worth_it?: number | null;
  is_cleared?: number | null;
  payment_method?: string | null;
  payment_card?: string | null;
  is_private?: number | null;
  private_until?: string | null;
  created_at: number;
  updated_at: number;
  is_deleted: number;
  sync_status: string;
  sync_version: number;
}

function rowToExpense(row: ExpenseRow): Expense {
  return {
    id: row.id,
    localId: row.local_id,
    serverId: row.server_id ?? undefined,
    userId: row.user_id,
    accountId: row.account_id,
    amount: row.amount,
    discountAmount: row.discount_amount ?? undefined,
    depositAmount: row.deposit_amount ?? undefined,
    tipAmount: row.tip_amount ?? undefined,
    currencyCode: row.currency_code as Currency,
    description: row.description ?? undefined,
    notes: row.notes ?? undefined,
    merchant: row.merchant ?? undefined,
    categoryId: row.category_id ?? undefined,
    date: new Date(row.date),
    time: row.time ?? undefined,
    location:
      row.location_lat != null && row.location_lng != null
        ? {
            lat: row.location_lat,
            lng: row.location_lng,
            name: row.location_name ?? undefined,
          }
        : undefined,
    receiptUrl: row.receipt_url ?? undefined,
    isRecurring: row.is_recurring === 1,
    recurringId: row.recurring_id ?? undefined,
    recurringPeriod: (row.recurring_period as RecurringPeriod) ?? undefined,
    recurringEndsOn: row.recurring_ends_on ?? null,
    source: row.source as ExpenseSource,
    externalRef: row.external_ref ?? undefined,
    isDebt: row.is_debt === 1,
    isDebtRepayment: row.is_debt_repayment === 1,
    isPlanned: row.is_planned === 1,
    isSplitReceivable: row.is_split_receivable === 1,
    debtContactName: row.debt_contact_name ?? undefined,
    debtDueDate: row.debt_due_date ? new Date(row.debt_due_date) : undefined,
    relatedDebtIncomeId: row.related_debt_income_id ?? undefined,
    createdByUserName: row.created_by_user_name ?? null,
    createdByApp:
      row.created_by_app_id && row.created_by_app_name
        ? { id: row.created_by_app_id, name: row.created_by_app_name }
        : null,
    paidByUserId: row.paid_by_user_id ?? null,
    userSubscriptionId: row.user_subscription_id ?? null,
    worthIt: row.worth_it == null ? null : row.worth_it === 1,
    isCleared: row.is_cleared === 1,
    paymentMethod: (row.payment_method as Expense['paymentMethod']) ?? undefined,
    paymentCard: row.payment_card ?? undefined,
    isPrivate: row.is_private == null ? undefined : row.is_private === 1,
    privateUntil: row.private_until ?? undefined,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
    isDeleted: row.is_deleted === 1,
    syncStatus: row.sync_status as SyncStatus,
    syncVersion: row.sync_version,
  };
}

function expenseToParams(expense: Expense): (string | number | null)[] {
  return [
    expense.id,
    expense.localId,
    expense.serverId ?? null,
    expense.userId,
    expense.accountId,
    expense.amount,
    expense.discountAmount ?? null,
    expense.depositAmount ?? null,
    expense.tipAmount ?? null,
    expense.currencyCode,
    expense.description ?? null,
    expense.notes ?? null,
    expense.merchant ?? null,
    expense.categoryId ?? null,
    expense.date.getTime(),
    expense.time ?? null,
    expense.location?.lat ?? null,
    expense.location?.lng ?? null,
    expense.location?.name ?? null,
    expense.receiptUrl ?? null,
    expense.isRecurring ? 1 : 0,
    expense.recurringId ?? null,
    expense.recurringPeriod ?? null,
    expense.source,
    expense.externalRef ?? null,
    expense.isDebt ? 1 : 0,
    expense.isDebtRepayment ? 1 : 0,
    expense.debtContactName ?? null,
    expense.debtDueDate ? expense.debtDueDate.getTime() : null,
    expense.relatedDebtIncomeId ?? null,
    expense.createdByUserName ?? null,
    expense.createdAt.getTime(),
    expense.updatedAt.getTime(),
    expense.isDeleted ? 1 : 0,
    expense.syncStatus,
    expense.syncVersion,
    expense.isPlanned ? 1 : 0,
    expense.paidByUserId ?? null,
    expense.isSplitReceivable ? 1 : 0,
    expense.createdByApp?.id ?? null,
    expense.createdByApp?.name ?? null,
    expense.userSubscriptionId ?? null,
    expense.worthIt == null ? null : expense.worthIt ? 1 : 0,
    expense.isCleared ? 1 : 0,
    expense.paymentMethod ?? null,
    expense.paymentCard ?? null,
    expense.isPrivate == null ? null : expense.isPrivate ? 1 : 0,
    expense.privateUntil ?? null,
    expense.recurringEndsOn ?? null,
  ];
}

/**
 * Every `expenses` column except `receipt_image`, for the list reads.
 *
 * `SELECT *` marshalled every stored receipt's base64 across JSI on each
 * hydrate (twice per pull), synchronously on the JS thread, only for
 * `rowToExpense` to drop it — tens of MB on a receipt-heavy account. The
 * receipt is read on its own by `getReceiptImageFromDb`. The list comes from
 * the live table, so a column added by a later ALTER is never silently
 * missing; an empty answer (the web mock) falls back to `*`.
 */
let expenseListColumns: string | null = null;
export async function getExpenseListColumns(): Promise<string> {
  if (expenseListColumns) return expenseListColumns;
  const cols = await executeSql<{ name: string }>('PRAGMA table_info(expenses)');
  const names = cols.map((c) => c.name).filter((n) => n && n !== 'receipt_image');
  if (names.length === 0) return '*';
  expenseListColumns = names.map((n) => `"${n}"`).join(', ');
  return expenseListColumns;
}

/** Test hook: forget the cached column list. */
export function resetExpenseListColumnsCache(): void {
  expenseListColumns = null;
}

export async function loadAllExpenses(accountId?: string): Promise<Expense[]> {
  if (accountId) {
    const cols = await getExpenseListColumns();
    const rows = await executeSql<ExpenseRow>(
      `SELECT ${cols} FROM expenses WHERE is_deleted = 0 AND (is_planned IS NULL OR is_planned = 0) AND account_id = ? ORDER BY date DESC`,
      [accountId],
    );
    return rows.map(rowToExpense);
  }
  const cols = await getExpenseListColumns();
  const rows = await executeSql<ExpenseRow>(
    `SELECT ${cols} FROM expenses WHERE is_deleted = 0 AND (is_planned IS NULL OR is_planned = 0) ORDER BY date DESC`,
  );
  return rows.map(rowToExpense);
}

export async function insertExpense(expense: Expense): Promise<void> {
  await executeSql(
    `INSERT INTO expenses (
      id, local_id, server_id, user_id, account_id, amount, discount_amount, deposit_amount, tip_amount, currency_code,
      description, notes, merchant, category_id, date, time,
      location_lat, location_lng, location_name, receipt_url,
      is_recurring, recurring_id, recurring_period, source, external_ref,
      is_debt, is_debt_repayment, debt_contact_name, debt_due_date, related_debt_income_id,
      created_by_user_name,
      created_at, updated_at,
      is_deleted, sync_status, sync_version, is_planned, paid_by_user_id, is_split_receivable,
      created_by_app_id, created_by_app_name, user_subscription_id, worth_it, is_cleared, payment_method, payment_card, is_private, private_until, recurring_ends_on
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    expenseToParams(expense),
  );
}

export async function updateExpenseInDb(
  id: string,
  updates: Partial<Expense>,
  updatedAt: Date,
  syncStatus: string,
): Promise<void> {
  const setClauses: string[] = [];
  const params: (string | number | null)[] = [];

  if (updates.amount !== undefined) {
    setClauses.push('amount = ?');
    params.push(updates.amount);
  }
  if (updates.discountAmount !== undefined) {
    setClauses.push('discount_amount = ?');
    params.push(updates.discountAmount ?? null);
  }
  if (updates.worthIt !== undefined) {
    setClauses.push('worth_it = ?');
    params.push(updates.worthIt == null ? null : updates.worthIt ? 1 : 0);
  }
  if (updates.paymentMethod !== undefined) {
    setClauses.push('payment_method = ?');
    params.push(updates.paymentMethod ?? null);
  }
  if (updates.paymentCard !== undefined) {
    setClauses.push('payment_card = ?');
    params.push(updates.paymentCard ?? null);
  }
  if (updates.isPrivate !== undefined) {
    setClauses.push('is_private = ?');
    params.push(updates.isPrivate ? 1 : 0);
  }
  if (updates.privateUntil !== undefined) {
    setClauses.push('private_until = ?');
    params.push(updates.privateUntil ?? null);
  }
  if (updates.isCleared !== undefined) {
    setClauses.push('is_cleared = ?');
    params.push(updates.isCleared ? 1 : 0);
  }
  if (updates.depositAmount !== undefined) {
    setClauses.push('deposit_amount = ?');
    params.push(updates.depositAmount ?? null);
  }
  if (updates.description !== undefined) {
    setClauses.push('description = ?');
    params.push(updates.description ?? null);
  }
  if (updates.merchant !== undefined) {
    setClauses.push('merchant = ?');
    params.push(updates.merchant ?? null);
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
  if (updates.isRecurring !== undefined) {
    setClauses.push('is_recurring = ?');
    params.push(updates.isRecurring ? 1 : 0);
  }
  if (updates.recurringId !== undefined) {
    setClauses.push('recurring_id = ?');
    params.push(updates.recurringId ?? null);
  }
  if (updates.recurringPeriod !== undefined) {
    setClauses.push('recurring_period = ?');
    params.push(updates.recurringPeriod ?? null);
  }
  if (updates.recurringEndsOn !== undefined) {
    setClauses.push('recurring_ends_on = ?');
    params.push(updates.recurringEndsOn);
  }
  if (updates.receiptUrl !== undefined) {
    setClauses.push('receipt_url = ?');
    params.push(updates.receiptUrl ?? null);
  }
  if (updates.location !== undefined) {
    setClauses.push('location_lat = ?');
    params.push(updates.location?.lat ?? null);
    setClauses.push('location_lng = ?');
    params.push(updates.location?.lng ?? null);
    setClauses.push('location_name = ?');
    params.push(updates.location?.name ?? null);
  }
  if (updates.isDebt !== undefined) {
    setClauses.push('is_debt = ?');
    params.push(updates.isDebt ? 1 : 0);
  }
  if (updates.isDebtRepayment !== undefined) {
    setClauses.push('is_debt_repayment = ?');
    params.push(updates.isDebtRepayment ? 1 : 0);
  }
  if (updates.isPlanned !== undefined) {
    setClauses.push('is_planned = ?');
    params.push(updates.isPlanned ? 1 : 0);
  }
  if (updates.isSplitReceivable !== undefined) {
    setClauses.push('is_split_receivable = ?');
    params.push(updates.isSplitReceivable ? 1 : 0);
  }
  if (updates.debtContactName !== undefined) {
    setClauses.push('debt_contact_name = ?');
    params.push(updates.debtContactName ?? null);
  }
  if (updates.debtDueDate !== undefined) {
    setClauses.push('debt_due_date = ?');
    params.push(updates.debtDueDate instanceof Date ? updates.debtDueDate.getTime() : (updates.debtDueDate ?? null));
  }
  if (updates.relatedDebtIncomeId !== undefined) {
    setClauses.push('related_debt_income_id = ?');
    params.push(updates.relatedDebtIncomeId ?? null);
  }
  if (updates.paidByUserId !== undefined) {
    setClauses.push('paid_by_user_id = ?');
    params.push(updates.paidByUserId ?? null);
  }

  setClauses.push('updated_at = ?');
  params.push(updatedAt.getTime());
  setClauses.push('sync_status = ?');
  params.push(syncStatus);

  params.push(id);

  await executeSql(
    // Never a deleted row: a late answer to its push would mark the pending delete as sent (ABA-1102).
    `UPDATE expenses SET ${setClauses.join(', ')} WHERE id = ? AND is_deleted = 0`,
    params,
  );
}

/**
 * Persist the server PK for a locally-created row (matched by its local id/clientId).
 * Anomaly-alert and push deep-links address expenses by their SERVER id, so without
 * this a freshly-created expense stays unreachable from its own alert until the next
 * full pull happens to backfill server_id. Targeted single-column update — no
 * updated_at / sync_status side effects.
 */
export async function setExpenseServerId(id: string, serverId: string): Promise<void> {
  await executeSql('UPDATE expenses SET server_id = ? WHERE id = ?', [serverId, id]);
}

/**
 * Re-home a locally-cached expense to another account after a server-side move.
 * The server has already reassigned accountId and remapped/cleared the category, so we
 * mirror that locally (account_id → target, category_id cleared) and mark the row synced —
 * it drops out of the current account's list and reappears (with the server's remapped
 * category) when the target account next pulls. No sync push is queued; the move is
 * server-authoritative.
 */
export async function moveExpenseAccountInDb(id: string, targetAccountId: string): Promise<void> {
  await executeSql(
    'UPDATE expenses SET account_id = ?, category_id = NULL, updated_at = ?, sync_status = ? WHERE id = ?',
    [targetAccountId, Date.now(), 'synced', id],
  );
  // Line items carry category ids of the SOURCE account; the server remapped them by name
  // into the target, but the move response doesn't return them. Clear them locally so no
  // wrong category is shown; the target account's next pull restores the remapped ones.
  // Deliberately leaves sync_status/updated_at alone — no push should be triggered.
  await executeSql('UPDATE expense_items SET category_id = NULL WHERE expense_id = ?', [id]);
}

/**
 * Whether a live expense with this externalRef exists in ANY account on the device.
 * Notification capture dedups through this rather than the in-memory store, which holds
 * only the current account: a bank push Android re-delivers after the user switched
 * accounts was otherwise booked a second time in the other account.
 */
export async function hasExpenseWithExternalRef(externalRef: string): Promise<boolean> {
  const rows = await executeSql<{ n: number }>(
    'SELECT COUNT(*) AS n FROM expenses WHERE external_ref = ? AND is_deleted = 0',
    [externalRef],
  );
  return Number(rows[0]?.n ?? 0) > 0;
}

/** Live rows of one account within a day of `around`, for the bank-push content match. */
export async function getExpensesForContentMatch(
  accountId: string,
  currencyCode: string,
  around: Date,
): Promise<{ amount: number; currencyCode: string; date: Date; merchant: string | null; description: string | null }[]> {
  const day = 86_400_000;
  const rows = await executeSql<{ amount: number; date: number; merchant: string | null; description: string | null }>(
    `SELECT amount, date, merchant, description FROM expenses
     WHERE account_id = ? AND currency_code = ? AND is_deleted = 0
       AND (is_planned IS NULL OR is_planned = 0) AND date BETWEEN ? AND ?`,
    [accountId, currencyCode, around.getTime() - day, around.getTime() + day],
  );
  return rows.map((r) => ({ ...r, currencyCode, date: new Date(r.date) }));
}

export async function saveReceiptImageLocally(
  expenseId: string,
  imageBase64: string,
  mimeType?: string,
): Promise<void> {
  await executeSql(
    'UPDATE expenses SET receipt_image = ?, receipt_image_mime = ?, updated_at = ?, sync_status = ? WHERE id = ?',
    [imageBase64, mimeType ?? 'image/jpeg', Date.now(), 'pending', expenseId],
  );
}

export async function getReceiptImageFromDb(
  expenseId: string,
): Promise<{ base64: string; mimeType: string } | null> {
  const rows = await executeSql<{ receipt_image: string | null; receipt_image_mime: string | null }>(
    'SELECT receipt_image, receipt_image_mime FROM expenses WHERE id = ?',
    [expenseId],
  );
  const row = rows[0];
  if (!row?.receipt_image) return null;
  return {
    base64: row.receipt_image,
    mimeType: row.receipt_image_mime ?? 'image/jpeg',
  };
}

export async function deleteReceiptImageLocally(
  expenseId: string,
): Promise<void> {
  await executeSql(
    'UPDATE expenses SET receipt_image = NULL, receipt_image_mime = NULL, updated_at = ?, sync_status = ? WHERE id = ?',
    [Date.now(), 'pending', expenseId],
  );
}

/**
 * Bulk set merchant for all of an account's non-deleted expenses whose merchant
 * exactly equals `from`. `to = null` clears it. Marks rows pending for sync.
 */
export async function bulkRenameMerchant(
  accountId: string,
  from: string,
  to: string | null,
): Promise<void> {
  await executeSql(
    `UPDATE expenses SET merchant = ?, updated_at = ?, sync_status = 'pending'
     WHERE account_id = ? AND merchant = ? AND is_deleted = 0`,
    [to, Date.now(), accountId, from],
  );
}

/**
 * Merge several merchant variants into one canonical name in a single UPDATE.
 * Account-scoped, marks affected rows pending for re-sync (re-encryption).
 * Rows already named `target` are skipped (no-op churn avoided).
 */
export async function bulkMergeMerchants(
  accountId: string,
  sources: string[],
  target: string,
): Promise<void> {
  if (sources.length === 0) return;
  const placeholders = sources.map(() => '?').join(', ');
  await executeSql(
    `UPDATE expenses SET merchant = ?, updated_at = ?, sync_status = 'pending'
     WHERE account_id = ? AND merchant IN (${placeholders}) AND merchant != ? AND is_deleted = 0`,
    [target, Date.now(), accountId, ...sources, target],
  );
}

export async function upsertExpense(expense: Expense): Promise<void> {
  await executeSql(
    `INSERT INTO expenses (
      id, local_id, server_id, user_id, account_id, amount, discount_amount, deposit_amount, tip_amount, currency_code,
      description, notes, merchant, category_id, date, time,
      location_lat, location_lng, location_name, receipt_url,
      is_recurring, recurring_id, recurring_period, source, external_ref,
      is_debt, is_debt_repayment, debt_contact_name, debt_due_date, related_debt_income_id,
      created_by_user_name,
      created_at, updated_at,
      is_deleted, sync_status, sync_version, is_planned, paid_by_user_id, is_split_receivable,
      created_by_app_id, created_by_app_name, user_subscription_id, worth_it, is_cleared, payment_method, payment_card, is_private, private_until, recurring_ends_on
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      local_id = excluded.local_id,
      server_id = excluded.server_id,
      user_id = excluded.user_id,
      account_id = excluded.account_id,
      amount = excluded.amount,
      discount_amount = COALESCE(excluded.discount_amount, discount_amount),
      deposit_amount = COALESCE(excluded.deposit_amount, deposit_amount),
      tip_amount = COALESCE(excluded.tip_amount, tip_amount),
      currency_code = excluded.currency_code,
      description = excluded.description,
      notes = excluded.notes,
      merchant = excluded.merchant,
      category_id = COALESCE(excluded.category_id, category_id),
      date = excluded.date,
      time = excluded.time,
      location_lat = excluded.location_lat,
      location_lng = excluded.location_lng,
      location_name = excluded.location_name,
      receipt_url = excluded.receipt_url,
      is_recurring = excluded.is_recurring,
      recurring_id = excluded.recurring_id,
      recurring_period = excluded.recurring_period,
      recurring_ends_on = excluded.recurring_ends_on,
      source = excluded.source,
      external_ref = COALESCE(excluded.external_ref, external_ref),
      is_debt = excluded.is_debt,
      is_debt_repayment = excluded.is_debt_repayment,
      is_planned = excluded.is_planned,
      debt_contact_name = excluded.debt_contact_name,
      debt_due_date = excluded.debt_due_date,
      related_debt_income_id = excluded.related_debt_income_id,
      created_by_user_name = COALESCE(excluded.created_by_user_name, created_by_user_name),
      created_by_app_id = COALESCE(excluded.created_by_app_id, created_by_app_id),
      created_by_app_name = COALESCE(excluded.created_by_app_name, created_by_app_name),
      paid_by_user_id = excluded.paid_by_user_id,
      created_at = excluded.created_at,
      updated_at = excluded.updated_at,
      is_deleted = excluded.is_deleted,
      sync_status = excluded.sync_status,
      sync_version = excluded.sync_version,
      is_split_receivable = excluded.is_split_receivable,
      user_subscription_id = COALESCE(excluded.user_subscription_id, user_subscription_id),
      worth_it = excluded.worth_it,
      is_cleared = excluded.is_cleared,
      payment_method = excluded.payment_method,
      payment_card = excluded.payment_card,
      is_private = excluded.is_private,
      private_until = excluded.private_until`,
    expenseToParams(expense),
  );
}

/**
 * A soft delete is `pending` until the server has it: `syncPendingExpenseDeletes`
 * resends it (ABA-749). Pass `synced` only when the server already holds the
 * delete — a row a pull found gone from the server.
 */
export async function softDeleteExpenseInDb(
  id: string,
  updatedAt: Date,
  syncStatus: 'pending' | 'synced' = 'pending',
): Promise<void> {
  await executeSql(
    'UPDATE expenses SET is_deleted = 1, updated_at = ?, sync_status = ? WHERE id = ?',
    [updatedAt.getTime(), syncStatus, id],
  );
}

/** The server already deleted this row: mark the local copy deleted AND synced, so nothing is resent. */
export async function softDeleteExpenseByServerId(serverId: string, updatedAt: Date): Promise<void> {
  await executeSql(
    "UPDATE expenses SET is_deleted = 1, updated_at = ?, sync_status = 'synced' WHERE id = ? OR server_id = ?",
    [updatedAt.getTime(), serverId, serverId],
  );
}

/**
 * Every live expense not sent yet, of any account and planned ones too, that the list in memory does
 * not hold. `before` leaves out a row whose first push may still be in flight.
 */
export async function loadUnsentExpenses(before: number, retryRefused = false): Promise<Expense[]> {
  const statuses = retryRefused ? "'pending', 'error'" : "'pending'";
  const cols = await getExpenseListColumns();
  const rows = await executeSql<ExpenseRow>(
    `SELECT ${cols} FROM expenses WHERE is_deleted = 0 AND sync_status IN (${statuses}) AND updated_at < ? ORDER BY updated_at`,
    [before],
  );
  return rows.map(rowToExpense);
}

/**
 * Ids of this account's deletes the server has not acknowledged yet (ABA-749),
 * newest first. `limit` bounds one resend pass: before ABA-749 no delete was ever
 * marked synced, so an existing install starts with its whole delete history here.
 */
export async function loadPendingExpenseDeleteIds(accountId: string, limit?: number): Promise<string[]> {
  const rows = await executeSql<{ id: string }>(
    "SELECT id FROM expenses WHERE is_deleted = 1 AND sync_status = 'pending' AND account_id = ? ORDER BY updated_at DESC" +
      (limit ? ' LIMIT ?' : ''),
    limit ? [accountId, limit] : [accountId],
  );
  return rows.map((r) => r.id);
}

/** Sync marker of every row of the account, deleted ones included — what a pull may overwrite (`pullProtection.ts`). */
export async function loadExpenseSyncState(accountId: string): Promise<RowSyncState[]> {
  const rows = await executeSql<{ id: string; sync_status: string; updated_at: number }>(
    'SELECT id, sync_status, updated_at FROM expenses WHERE account_id = ?',
    [accountId],
  );
  return rows.map((r) => ({ id: r.id, syncStatus: r.sync_status, updatedAt: Number(r.updated_at) }));
}

/** The server holds this delete: stop resending it. */
export async function markExpenseDeleteSynced(id: string): Promise<void> {
  await executeSql("UPDATE expenses SET sync_status = 'synced' WHERE id = ? AND is_deleted = 1", [id]);
}

export async function clearAllExpenses(): Promise<void> {
  await executeSql('DELETE FROM expense_items', []);
  await executeSql('DELETE FROM expense_receipt_parts', []);
  await executeSql('DELETE FROM expenses', []);
}

export async function loadDebtExpenses(accountId: string): Promise<Expense[]> {
  const cols = await getExpenseListColumns();
  const rows = await executeSql<ExpenseRow>(
    `SELECT ${cols} FROM expenses WHERE is_deleted = 0 AND account_id = ? AND is_debt = 1 ORDER BY date DESC`,
    [accountId],
  );
  return rows.map(rowToExpense);
}

export async function loadRepaymentExpensesForIncome(incomeId: string): Promise<Expense[]> {
  const cols = await getExpenseListColumns();
  const rows = await executeSql<ExpenseRow>(
    `SELECT ${cols} FROM expenses WHERE is_deleted = 0 AND is_debt_repayment = 1 AND related_debt_income_id = ? ORDER BY date ASC`,
    [incomeId],
  );
  return rows.map(rowToExpense);
}

/**
 * Number of transactions this account holds locally, expenses and incomes both.
 *
 * Exists for the first-run check, which must NOT read the in-memory stores:
 * they fill from SQLite after the cold-start gate opens, so an established user
 * looks empty for a moment on every cold start — long enough to be sent to
 * onboarding on top of their own data. Reading the table is race-free by
 * construction.
 *
 * Mirrors loadAllExpenses' filters so a planned expense (which never counts as
 * spending anywhere else either) does not make an empty account look used.
 */
export async function countTransactions(accountId: string): Promise<number> {
  const rows = await executeSql<{ n: number }>(
    `SELECT
       (SELECT COUNT(*) FROM expenses
         WHERE account_id = ? AND is_deleted = 0
           AND (is_planned IS NULL OR is_planned = 0))
     + (SELECT COUNT(*) FROM incomes
         WHERE account_id = ? AND is_deleted = 0) AS n`,
    [accountId, accountId],
  );
  return Number(rows[0]?.n ?? 0);
}

/**
 * Drops what this device had stored of an expense somebody else has since made private. The pull
 * upsert COALESCEs some columns and only inserts receipt lines, so neither would remove them.
 */
export async function scrubHiddenExpense(id: string): Promise<void> {
  await executeSql(
    `UPDATE expenses SET discount_amount = NULL, deposit_amount = NULL, tip_amount = NULL,
       external_ref = NULL, receipt_url = NULL, receipt_image = NULL WHERE id = ?`,
    [id],
  );
  await executeSql('DELETE FROM expense_items WHERE expense_id = ?', [id]);
  await executeSql('DELETE FROM expense_tags WHERE expense_id = ?', [id]);
}

/**
 * Mirrors a conversion to a transfer (or its undo), which the server has already applied: marked
 * `synced`, so nothing is pushed. `id` may be the local or the server id.
 */
export async function setConvertedExpenseDeleted(id: string, isDeleted: boolean): Promise<void> {
  await executeSql(
    "UPDATE expenses SET is_deleted = ?, updated_at = ?, sync_status = 'synced' WHERE (id = ? OR server_id = ?) AND sync_status = 'synced'",
    [isDeleted ? 1 : 0, Date.now(), id, id],
  );
}
