import type {
  InstallmentPlan,
  InstallmentIntervalUnit,
  InstallmentMatch,
  InstallmentPayoffCandidate,
  ServiceKind,
} from '@budget/shared-types';
import { httpClient } from './http-client';

/**
 * Body of `POST /installments` (the API's `CreateInstallmentPlanDto`). Dates are `YYYY-MM-DD`. The
 * schedule is an even split of a total, or `payments`, a supplier's table row by row.
 */
export type CreateInstallmentPlanInput = {
  name: string;
  currencyCode: string;
  categoryId?: string;
  service?: ServiceKind;
  propertyLabel?: string;
} & (
  | {
      totalAmount: number;
      paymentCount: number;
      intervalUnit: InstallmentIntervalUnit;
      intervalCount?: number;
      firstDueDate: string;
    }
  | { payments: { dueDate: string; amount: number; paid?: boolean }[] }
);

/** One currency's pending payments due in a range (`GET /installments/committed`). */
export interface InstallmentCommitted {
  currencyCode: string;
  amount: number;
}

/** Body of `PATCH /installments/:id`. `categoryId: null` clears the category; absent keeps it. */
export interface UpdateInstallmentPlanInput {
  name?: string;
  categoryId?: string | null;
  /** Service plans only. */
  service?: ServiceKind;
  payments?: { id: string; amount: number; dueDate: string }[];
}

/** The paid payment an expense was booked for (`GET /installments/by-expense/:id`). */
export interface InstallmentExpenseLink {
  planId: string;
  paymentId: string;
  planName: string;
  seq: number;
  paymentCount: number;
  /** How many payments the expense covers: more than 1 for an early payoff. */
  payoffCount?: number;
}

/** Body of `POST /installments/:id/payoff`. With `expenseId` the existing expense is linked. */
export interface PayOffInstallmentInput {
  amount: number;
  date?: string;
  expenseId?: string;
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
      `/installments/committed?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&scope=purchases`,
    );
  },

  createInstallmentPlan(dto: CreateInstallmentPlanInput) {
    return httpClient.request<InstallmentPlan>('/installments', {
      method: 'POST',
      body: JSON.stringify(dto),
    });
  },

  /** Marks one payment paid; the server books its expense, or links `expenseId`. Returns the updated plan. */
  payInstallment(planId: string, paymentId: string, date?: string, expenseId?: string) {
    return httpClient.request<InstallmentPlan>(
      `/installments/${encodeURIComponent(planId)}/payments/${encodeURIComponent(paymentId)}/pay`,
      { method: 'POST', body: JSON.stringify({ date, expenseId }) },
    );
  },

  /** Closes the plan with one expense (a new one, or the linked `expenseId`). */
  payOffInstallmentPlan(planId: string, dto: PayOffInstallmentInput) {
    return httpClient.request<InstallmentPlan>(`/installments/${encodeURIComponent(planId)}/payoff`, {
      method: 'POST',
      body: JSON.stringify(dto),
    });
  },

  getInstallmentPayoffCandidates(planId: string, date: string, amount: number) {
    return httpClient.request<InstallmentPayoffCandidate[]>(
      `/installments/${encodeURIComponent(planId)}/payoff-candidates?date=${encodeURIComponent(date)}&amount=${amount}`,
    );
  },

  /** Recorded expenses that look like payments of this plan. */
  getInstallmentMatches(planId: string) {
    return httpClient.request<InstallmentMatch[]>(`/installments/${encodeURIComponent(planId)}/matches`);
  },

  linkInstallmentExpenses(planId: string, links: { paymentId: string; expenseId: string }[]) {
    return httpClient.request<InstallmentPlan>(`/installments/${encodeURIComponent(planId)}/link`, {
      method: 'POST',
      body: JSON.stringify({ links }),
    });
  },

  updateInstallmentPlan(id: string, dto: UpdateInstallmentPlanInput) {
    return httpClient.request<InstallmentPlan>(`/installments/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(dto),
    });
  },

  /** Returns a paid payment to unpaid; `removeExpense` also deletes the expense it booked. */
  undoInstallmentPayment(planId: string, paymentId: string, removeExpense: boolean) {
    return httpClient.request<InstallmentPlan>(
      `/installments/${encodeURIComponent(planId)}/payments/${encodeURIComponent(paymentId)}/undo`,
      { method: 'POST', body: JSON.stringify({ removeExpense }) },
    );
  },

  getInstallmentByExpense(expenseId: string) {
    return httpClient.request<{ payment: InstallmentExpenseLink | null }>(
      `/installments/by-expense/${encodeURIComponent(expenseId)}`,
    );
  },

  cancelInstallmentPlan(id: string) {
    return httpClient.request<void>(`/installments/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
};
