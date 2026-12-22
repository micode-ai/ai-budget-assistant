import { create } from 'zustand';
import type { Loan } from '@budget/shared-types';
import { api } from '@/services/api';
import type { LoanInput, LoanPatch } from '@/services/loans.api';
import { useAccountStore } from '@/stores/accountStore';

interface LoanState {
  loans: Loan[];
  /** The account `loans` was last successfully loaded for (null = not loaded). */
  loadedAccountId: string | null;
  /** The account whose last load failed. */
  errorAccountId: string | null;
  loadLoans: () => Promise<void>;
  createLoan: (dto: LoanInput) => Promise<void>;
  updateLoan: (id: string, patch: LoanPatch) => Promise<void>;
  deleteLoan: (id: string) => Promise<void>;
  reset: () => void;
}

let loadSeq = 0;

export const useLoanStore = create<LoanState>((set) => ({
  loans: [],
  loadedAccountId: null,
  errorAccountId: null,

  async loadLoans() {
    const accountId = useAccountStore.getState().currentAccountId;
    const seq = ++loadSeq;
    const stale = () => seq !== loadSeq || useAccountStore.getState().currentAccountId !== accountId;
    set({ errorAccountId: null });
    try {
      const loans = await api.getLoans();
      if (!stale()) set({ loans, loadedAccountId: accountId });
    } catch {
      if (!stale()) set({ errorAccountId: accountId });
    }
  },

  async createLoan(dto) {
    const loan = await api.createLoan(dto);
    // A list that was never loaded for this account stays unloaded.
    set((s) => (s.loadedAccountId === loan.accountId ? { loans: [loan, ...s.loans] } : {}));
  },

  async updateLoan(id, patch) {
    const updated = await api.updateLoan(id, patch);
    set((s) => ({ loans: s.loans.map((loan) => (loan.id === id ? updated : loan)) }));
  },

  async deleteLoan(id) {
    await api.deleteLoan(id);
    set((s) => ({ loans: s.loans.filter((loan) => loan.id !== id) }));
  },

  reset() {
    loadSeq++;
    set({ loans: [], loadedAccountId: null, errorAccountId: null });
  },
}));
