import { httpClient } from './http-client';
import type { Loan, LoanOverpaymentCandidate } from '@budget/shared-types';

export type LoanInput = Pick<
  Loan,
  'name' | 'principal' | 'currencyCode' | 'annualRate' | 'termMonths' | 'startDate' | 'paymentDay' | 'rateType' | 'matchText'
>;
export type LoanPatch = Partial<LoanInput & Pick<Loan, 'balanceOverride' | 'balanceAsOf' | 'rateChanges' | 'overpayments'>>;

export const loansApi = {
  getLoans() {
    return httpClient.request<Loan[]>('/loans');
  },
  getLoanOverpaymentCandidates(id: string, date: string, amount: number) {
    return httpClient.request<LoanOverpaymentCandidate[]>(
      `/loans/${id}/overpayment-candidates?date=${date}&amount=${amount}`,
    );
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
