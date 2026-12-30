import type { ExpenseDocumentMeta, Income } from '@budget/shared-types';
import type { CreateIncomeDto, UpdateIncomeDto } from '@budget/shared-types';
import type { PaginatedResponse } from '@budget/shared-types';
import { httpClient } from './http-client';
import { downloadZip } from './zipDownload';

/** Accepts UpdateIncomeDto with date as string or Date (JSON.stringify normalises both). */
type UpdateIncomeInput = Omit<UpdateIncomeDto, 'date' | 'debtDueDate'> & {
  date?: string | Date;
  debtDueDate?: string | Date | null;
  [key: string]: unknown;
};

export const incomesApi = {
  getIncomes(filters?: { startDate?: string; endDate?: string; categoryId?: string }) {
    const params = new URLSearchParams();
    params.append('limit', '10000');
    if (filters?.startDate) params.append('startDate', filters.startDate);
    if (filters?.endDate) params.append('endDate', filters.endDate);
    if (filters?.categoryId) params.append('categoryId', filters.categoryId);
    return httpClient.request<PaginatedResponse<Income>>(`/incomes?${params.toString()}`);
  },

  /** `options.accountId` pins `X-Account-Id`: a queued row goes to ITS account, whatever is selected. */
  createIncome(data: CreateIncomeDto, options?: { accountId?: string }) {
    return httpClient.request<Income>('/incomes', {
      method: 'POST',
      body: JSON.stringify(data),
      ...(options?.accountId ? { headers: { 'X-Account-Id': options.accountId } } : {}),
    });
  },

  updateIncome(id: string, data: UpdateIncomeInput) {
    return httpClient.request<Income>(`/incomes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  /**
   * One live income by its server PK (or clientId); 404 when deleted or not in that account.
   * `options.accountId` pins `X-Account-Id` like `deleteIncome`: H8 re-reads the mirror row in its
   * own account before anything is written.
   */
  getIncome(id: string, options?: { accountId?: string }) {
    return httpClient.request<Income>(`/incomes/${id}`, {
      ...(options?.accountId ? { headers: { 'X-Account-Id': options.accountId } } : {}),
    });
  },

  /**
   * `options.accountId` pins `X-Account-Id` for a row in another of the user's accounts (H8 deletes
   * the mirror row there), like `children.api.ts`. Without it the current account is sent.
   */
  deleteIncome(id: string, options?: { accountId?: string }) {
    return httpClient.request<void>(`/incomes/${id}`, {
      method: 'DELETE',
      ...(options?.accountId ? { headers: { 'X-Account-Id': options.accountId } } : {}),
    });
  },

  /** Payslips / invoices attached to an income (metadata only). The income's author only. */
  /** Every file on the caller's own incomes, filtered (the vault's income side). */
  listIncomeVault(query: string) {
    return httpClient.request<import('@/features/receipt/receiptVault').IncomeVaultPage>(
      `/incomes/documents${query ? `?${query}` : ''}`,
    );
  },

  exportIncomeZip(query: string) {
    return downloadZip(`/incomes/documents/export${query ? `?${query}` : ''}`, 'income.zip');
  },

  listIncomeDocuments(incomeId: string) {
    return httpClient.request<ExpenseDocumentMeta[]>(`/incomes/${incomeId}/documents`);
  },

  addIncomeDocument(incomeId: string, doc: { name: string; mimeType: string; dataBase64: string }) {
    return httpClient.request<ExpenseDocumentMeta>(`/incomes/${incomeId}/documents`, {
      method: 'POST',
      body: JSON.stringify(doc),
    });
  },

  getIncomeDocument(incomeId: string, docId: string) {
    return httpClient.request<ExpenseDocumentMeta & { dataBase64: string }>(
      `/incomes/${incomeId}/documents/${docId}`,
    );
  },

  deleteIncomeDocument(incomeId: string, docId: string) {
    return httpClient.request<{ success: boolean }>(`/incomes/${incomeId}/documents/${docId}`, {
      method: 'DELETE',
    });
  },

  getIncomeDocumentMarks() {
    return httpClient.request<{ incomeIds: string[] }>('/incomes/document-marks');
  },

  bulkUpdateIncomes(data: { ids: string[]; categoryId?: string | null }) {
    return httpClient.request<{ updated: number; complete?: boolean }>('/incomes/bulk', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },
};
