import type { Budget, BudgetProgress, BudgetHistoryEntry, BudgetSuggestionsResponse } from '@budget/shared-types';
import type { CreateBudgetDto, UpdateBudgetDto } from '@budget/shared-types';
import { httpClient } from './http-client';

export const budgetsApi = {
  getBudgets() {
    return httpClient.request<Budget[]>('/budgets');
  },

  getBudgetSuggestions() {
    return httpClient.request<BudgetSuggestionsResponse>('/budgets/suggestions');
  },

  /** `accountId` names a target account other than the current one (e.g. a just-created trip). */
  createBudget(data: CreateBudgetDto, accountId?: string) {
    return httpClient.request<Budget>('/budgets', {
      method: 'POST',
      ...(accountId ? { headers: { 'X-Account-Id': accountId } } : {}),
      body: JSON.stringify(data),
    });
  },

  updateBudget(id: string, data: UpdateBudgetDto, accountId?: string) {
    return httpClient.request<Budget>(`/budgets/${id}`, {
      method: 'PATCH',
      ...(accountId ? { headers: { 'X-Account-Id': accountId } } : {}),
      body: JSON.stringify(data),
    });
  },

  setBudgetPeriodLimit(id: string, periodStart: string, data: { amount: number; note?: string }) {
    return httpClient.request<Budget>(`/budgets/${id}/period-limits/${periodStart}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  removeBudgetPeriodLimit(id: string, periodStart: string) {
    return httpClient.request<Budget>(`/budgets/${id}/period-limits/${periodStart}`, {
      method: 'DELETE',
    });
  },

  deleteBudget(id: string) {
    return httpClient.request<void>(`/budgets/${id}`, { method: 'DELETE' });
  },

  getBudgetProgress(id: string) {
    return httpClient.request<BudgetProgress>(`/budgets/${id}/progress`);
  },

  getBudgetHistory(id: string, periods = 6) {
    return httpClient.request<BudgetHistoryEntry[]>(`/budgets/${id}/history?periods=${periods}`);
  },
};
