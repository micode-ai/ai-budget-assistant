import { httpClient } from './http-client';
import type { Loan } from '@budget/shared-types';

export type LoanInput = Pick<
  Loan,
  'name' | 'principal' | 'currencyCode' | 'annualRate' | 'termMonths' | 'startDate' | 'paymentDay' | 'rateType' | 'matchText'
>;
export type LoanPatch = Partial<LoanInput & Pick<Loan, 'balanceOverride' | 'balanceAsOf' | 'rateChanges'>>;

export const loansApi = {
  getLoans() {
    return httpClient.request<Loan[]>('/loans');
  },
  createLoan(dto: LoanInput) {
    return httpClient.request<Loan>('/loans', { method: 'POST', body: JSON.stringify(dto) });
  },
  updateLoan(id: string, dto: LoanPatch) {
    return httpClient.request<Loan>(`/loans/${id}`, { method: 'PATCH', body: JSON.stringify(dto) });
  },
  deleteLoan(id: string) {
    return httpClient.request<void>(`/loans/${id}`, { method: 'DELETE' });
  },
};
