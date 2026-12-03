import type { InstallmentPlan, InstallmentIntervalUnit } from '@budget/shared-types';
import { httpClient } from './http-client';

/** Body of `POST /installments` (the API's `CreateInstallmentPlanDto`). Dates are `YYYY-MM-DD`. */
export interface CreateInstallmentPlanInput {
  name: string;
  totalAmount: number;
  currencyCode: string;
  paymentCount: number;
  intervalUnit: InstallmentIntervalUnit;
  intervalCount?: number;
  firstDueDate: string;
  categoryId?: string;
}

/** One currency's pending payments due in a range (`GET /installments/committed`). */
export interface InstallmentCommitted {
  currencyCode: string;
  amount: number;
}

export const installmentsApi = {
  getInstallmentPlans(status?: string) {
    const query = status ? `?status=${encodeURIComponent(status)}` : '';
    return httpClient.request<InstallmentPlan[]>(`/installments${query}`);
  },

  getInstallmentPlan(id: string) {
    return httpClient.request<InstallmentPlan>(`/installments/${encodeURIComponent(id)}`);
  },

  getInstallmentsCommitted(from: string, to: string) {
    return httpClient.request<InstallmentCommitted[]>(
      `/installments/committed?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
    );
  },

  createInstallmentPlan(dto: CreateInstallmentPlanInput) {
    return httpClient.request<InstallmentPlan>('/installments', {
      method: 'POST',
      body: JSON.stringify(dto),
    });
  },

  /** Marks one payment paid and books its expense on the server; returns the updated plan. */
  payInstallment(planId: string, paymentId: string, date?: string) {
    return httpClient.request<InstallmentPlan>(
      `/installments/${encodeURIComponent(planId)}/payments/${encodeURIComponent(paymentId)}/pay`,
      { method: 'POST', body: JSON.stringify(date ? { date } : {}) },
    );
  },

  cancelInstallmentPlan(id: string) {
    return httpClient.request<void>(`/installments/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
};
