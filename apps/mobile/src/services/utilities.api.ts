import { httpClient } from './http-client';
import type {
  ReadUtilityDocumentRequest,
  ServiceCostSummary,
  ServiceKind,
  UpsertUtilityReadingRequest,
  UtilityDocumentReading,
  UtilityReading,
  UtilitySummary,
} from '@budget/shared-types';

/**
 * Utility bill readings (`/utilities`, docs/contracts/utility-bill-readings.md). Online only,
 * like vehicles: no SQLite mirror. Expense ids may be the device id; the server resolves them.
 */
export const utilitiesApi = {
  getUtilitySummary(property?: string): Promise<UtilitySummary> {
    const qs = property ? `?property=${encodeURIComponent(property)}` : '';
    return httpClient.request<UtilitySummary>(`/utilities/summary${qs}`);
  },

  /** What each service cost over the last 12 months, consumption or not. */
  getServiceCosts(property?: string): Promise<ServiceCostSummary> {
    const qs = property ? `?property=${encodeURIComponent(property)}` : '';
    return httpClient.request<ServiceCostSummary>(`/utilities/costs${qs}`);
  },

  /** What a bill is for; `none` = not a bill. Also holds for the supplier's other bills. */
  setBillService(expenseId: string, service: ServiceKind | 'none'): Promise<{ success: boolean }> {
    return httpClient.request<{ success: boolean }>('/utilities/bill-service', {
      method: 'PUT',
      body: JSON.stringify({ expenseId, service }),
    });
  },

  getUtilityReading(expenseId: string): Promise<UtilityReading | null> {
    return httpClient.request<UtilityReading | null>(`/utilities/readings/${encodeURIComponent(expenseId)}`);
  },

  upsertUtilityReading(expenseId: string, data: UpsertUtilityReadingRequest): Promise<UtilityReading> {
    return httpClient.request<UtilityReading>(`/utilities/readings/${encodeURIComponent(expenseId)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  /** Costs one AI request. The file is read and not stored. */
  readUtilityDocument(data: ReadUtilityDocumentRequest): Promise<UtilityDocumentReading> {
    return httpClient.request<UtilityDocumentReading>('/utilities/read-document', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  deleteUtilityReading(expenseId: string): Promise<{ success: boolean }> {
    return httpClient.request<{ success: boolean }>(`/utilities/readings/${encodeURIComponent(expenseId)}`, {
      method: 'DELETE',
    });
  },
};
