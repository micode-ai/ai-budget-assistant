import type { Expense, ExpenseItem, ExpenseCategorySplit, ReceiptImagePart, ExpenseDocumentMeta } from '@budget/shared-types';
import type { CreateExpenseDto, UpdateExpenseDto, MergeExpensesDto, MergeExpensesResponse, MoveExpenseResponse } from '@budget/shared-types';
import type { PaginatedResponse, WorthItSummary, WorthItCheckInItem } from '@budget/shared-types';
import { httpClient } from './http-client';

/** Accepts UpdateExpenseDto with date as string or Date (JSON.stringify normalises both). */
type UpdateExpenseInput = Omit<UpdateExpenseDto, 'date' | 'debtDueDate'> & {
  date?: string | Date;
  debtDueDate?: string | Date | null;
  [key: string]: unknown;
};

export const expensesApi = {
  getExpenses(filters?: { startDate?: string; endDate?: string; categoryId?: string }) {
    const params = new URLSearchParams();
    params.append('limit', '10000');
    if (filters?.startDate) params.append('startDate', filters.startDate);
    if (filters?.endDate) params.append('endDate', filters.endDate);
    if (filters?.categoryId) params.append('categoryId', filters.categoryId);
    return httpClient.request<PaginatedResponse<Expense>>(`/expenses?${params.toString()}`);
  },

  /** `options.accountId` pins `X-Account-Id`: a queued row goes to ITS account, whatever is selected. */
  createExpense(data: CreateExpenseDto, options?: { accountId?: string }) {
    return httpClient.request<Expense>('/expenses', {
      method: 'POST',
      body: JSON.stringify(data),
      ...(options?.accountId ? { headers: { 'X-Account-Id': options.accountId } } : {}),
    });
  },

  updateExpense(id: string, data: UpdateExpenseInput) {
    return httpClient.request<Expense>(`/expenses/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  /**
   * One live expense by its server PK (or clientId); 404 when deleted or not in that account.
   * `options.accountId` pins `X-Account-Id` like `deleteExpense`: H8 re-reads the mirror row in its
   * own account before anything is written.
   */
  getExpense(id: string, options?: { accountId?: string }) {
    return httpClient.request<Expense>(`/expenses/${id}`, {
      ...(options?.accountId ? { headers: { 'X-Account-Id': options.accountId } } : {}),
    });
  },

  /**
   * `options.accountId` pins `X-Account-Id` for a row in another of the user's accounts (H8 deletes
   * the mirror row there), like `children.api.ts`. Without it the current account is sent.
   */
  deleteExpense(id: string, options?: { accountId?: string }) {
    return httpClient.request<void>(`/expenses/${id}`, {
      method: 'DELETE',
      ...(options?.accountId ? { headers: { 'X-Account-Id': options.accountId } } : {}),
    });
  },

  bulkUpdateExpenses(data: { ids: string[]; categoryId?: string | null; tagIds?: string[]; isDeleted?: boolean }) {
    return httpClient.request<{ updated: number }>('/expenses/bulk', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  stopRecurringExpense(id: string) {
    return httpClient.request<{ id: string; isRecurring: boolean }>(`/expenses/${id}/stop-recurring`, {
      method: 'PATCH',
    });
  },

  getExpenseItems(expenseId: string) {
    return httpClient.request<ExpenseItem[]>(`/expenses/${expenseId}/items`);
  },

  createExpenseItem(expenseId: string, data: { description: string; quantity: number; unitPrice: number; totalPrice: number; lineDiscount?: number; sortOrder?: number; expenseAmount?: number }) {
    return httpClient.request<ExpenseItem>(`/expenses/${expenseId}/items`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateExpenseItem(expenseId: string, itemId: string, data: { description?: string; quantity?: number; unitPrice?: number; totalPrice?: number; lineDiscount?: number; sortOrder?: number; expenseAmount?: number }) {
    return httpClient.request<ExpenseItem>(`/expenses/${expenseId}/items/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  deleteExpenseItem(expenseId: string, itemId: string, expenseAmount?: number) {
    const query = expenseAmount === undefined ? '' : `?expenseAmount=${encodeURIComponent(String(expenseAmount))}`;
    return httpClient.request<void>(`/expenses/${expenseId}/items/${itemId}${query}`, {
      method: 'DELETE',
    });
  },

  /** Receipt vault: metadata of every expense with a stored receipt image (no image bytes). */
  listReceipts(query: string) {
    return httpClient.request<import('@/features/receipt/receiptVault').ReceiptVaultPage>(
      `/expenses/receipts${query ? `?${query}` : ''}`,
    );
  },

  /**
   * The vault's current filters as one ZIP (images/PDFs + index.csv). Binary body, so it
   * bypasses `httpClient.request` (JSON only) like the backup export does.
   */
  async exportReceiptsZip(query: string): Promise<{ blob: Blob; fileName: string; skippedEncrypted: number; truncated: boolean }> {
    const token = await httpClient.getAuthToken();
    const accountId = httpClient.accountIdGetter?.();
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (accountId) headers['X-Account-Id'] = accountId;
    const response = await fetch(`${httpClient.baseUrl}/expenses/receipts/export${query ? `?${query}` : ''}`, { headers });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      const err = new Error(body?.message || `HTTP ${response.status}`) as Error & { status?: number; code?: string };
      err.status = response.status;
      err.code = body?.code;
      throw err;
    }
    const disposition = response.headers.get('Content-Disposition') ?? '';
    const fileName = /filename="?([^";]+)"?/.exec(disposition)?.[1] ?? 'receipts.zip';
    return {
      blob: await response.blob(),
      fileName,
      skippedEncrypted: Number(response.headers.get('X-Export-Skipped-Encrypted') ?? 0) || 0,
      truncated: response.headers.get('X-Export-Truncated') === 'true',
    };
  },

  /** Marks exactly these expenses (server PK or local id) as checked against the bank. */
  markExpensesCleared(ids: string[], cleared = true) {
    return httpClient.request<{ updated: number }>('/expenses/cleared', {
      method: 'PATCH',
      body: JSON.stringify({ ids, cleared }),
    });
  },

  /** "Worth it?" regret share per category and merchant (rated purchases only). */
  getWorthItSummary(range?: { from?: string; to?: string }) {
    const params = new URLSearchParams();
    if (range?.from) params.append('from', range.from);
    if (range?.to) params.append('to', range.to);
    const q = params.toString();
    return httpClient.request<WorthItSummary>(`/expenses/worth-it/summary${q ? `?${q}` : ''}`);
  },

  /** Up to `limit` unrated purchases above `minAmount` from the last 14 days. */
  getWorthItCheckIn(opts?: { minAmount?: number; limit?: number }) {
    const params = new URLSearchParams();
    if (opts?.minAmount !== undefined) params.append('minAmount', String(opts.minAmount));
    if (opts?.limit !== undefined) params.append('limit', String(opts.limit));
    const q = params.toString();
    return httpClient.request<WorthItCheckInItem[]>(`/expenses/worth-it/check-in${q ? `?${q}` : ''}`);
  },

  /** Merchants that have at least one stored receipt, most receipts first. */
  listReceiptMerchants() {
    return httpClient.request<import('@/features/receipt/receiptVault').ReceiptVaultMerchant[]>(
      '/expenses/receipts/merchants',
    );
  },

  getReceiptImage(expenseId: string) {
    return httpClient.request<{ imageBase64: string; mimeType?: string }>(
      `/expenses/${expenseId}/receipt-image`,
    );
  },

  saveReceiptImage(expenseId: string, imageBase64: string, mimeType?: string) {
    return httpClient.request<{ success: boolean }>(`/expenses/${expenseId}/receipt-image`, {
      method: 'PUT',
      body: JSON.stringify({ imageBase64, mimeType }),
    });
  },

  /** Every part of the receipt, part 1 first; `[]` when the expense has no receipt. */
  getReceiptParts(expenseId: string, opts?: { from?: 2 }) {
    return httpClient.request<{ index: number; imageBase64: string; mimeType: string }[]>(
      `/expenses/${expenseId}/receipt-parts${opts?.from ? `?from=${opts.from}` : ''}`,
    );
  },

  /** Replaces the whole receipt with `parts` (1-4, top to bottom) in one request. */
  saveReceiptParts(expenseId: string, parts: ReceiptImagePart[]) {
    return httpClient.request<{ success: boolean }>(`/expenses/${expenseId}/receipt-parts`, {
      method: 'PUT',
      body: JSON.stringify({ parts }),
    });
  },

  /** Invoice PDFs / warranty photos attached to an expense (metadata only). */
  listExpenseDocuments(expenseId: string) {
    return httpClient.request<ExpenseDocumentMeta[]>(`/expenses/${expenseId}/documents`);
  },

  addExpenseDocument(expenseId: string, doc: { name: string; mimeType: string; dataBase64: string }) {
    return httpClient.request<ExpenseDocumentMeta>(`/expenses/${expenseId}/documents`, {
      method: 'POST',
      body: JSON.stringify(doc),
    });
  },

  getExpenseDocument(expenseId: string, docId: string) {
    return httpClient.request<ExpenseDocumentMeta & { dataBase64: string }>(
      `/expenses/${expenseId}/documents/${docId}`,
    );
  },

  deleteExpenseDocument(expenseId: string, docId: string) {
    return httpClient.request<{ success: boolean }>(`/expenses/${expenseId}/documents/${docId}`, {
      method: 'DELETE',
    });
  },

  deleteReceiptImage(expenseId: string) {
    return httpClient.request<{ success: boolean }>(`/expenses/${expenseId}/receipt-image`, {
      method: 'DELETE',
    });
  },

  setExpenseSplits(
    expenseId: string,
    splits: { categoryId: string; amount: number; percentage: number; notes?: string }[],
  ) {
    return httpClient.request<ExpenseCategorySplit[]>(`/expenses/${expenseId}/splits`, {
      method: 'POST',
      body: JSON.stringify({ splits }),
    });
  },

  removeExpenseSplits(expenseId: string) {
    return httpClient.request<void>(`/expenses/${expenseId}/splits`, { method: 'DELETE' });
  },

  mergeExpenses(body: MergeExpensesDto): Promise<MergeExpensesResponse> {
    return httpClient.request<MergeExpensesResponse>('/expenses/merge', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  moveExpense(id: string, targetAccountId: string): Promise<MoveExpenseResponse> {
    return httpClient.request<MoveExpenseResponse>(`/expenses/${id}/move`, {
      method: 'POST',
      body: JSON.stringify({ targetAccountId }),
    });
  },
};
