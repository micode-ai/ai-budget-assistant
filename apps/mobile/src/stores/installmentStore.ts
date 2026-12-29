import { create } from 'zustand';
import type { InstallmentPlan } from '@budget/shared-types';
import { api } from '@/services/api';
import type {
  CreateInstallmentPlanInput,
  InstallmentCommitted,
  PayOffInstallmentInput,
  UpdateInstallmentPlanInput,
} from '@/services/installments.api';
import { toDateInputValue } from '@/utils/dateInput';
import { committedRange } from '@/features/installments/installmentDisplay';
import { useAccountStore } from './accountStore';

/**
 * Instalment / BNPL plans (ABA-914). Online REST, no SQLite mirror: a plan is
 * booked server-side (paying one creates the expense there), so the server is
 * the only source of truth.
 *
 * `status` keeps a failed load apart from a successful empty one — `'error'`
 * shows a retry, never the "no plans yet" empty state (the web-data-loading
 * rule). Writes throw to the caller, which reports them.
 */
export type InstallmentLoadStatus = 'idle' | 'loading' | 'ready' | 'error';

interface InstallmentState {
  plans: InstallmentPlan[];
  /** Pending payments due in the next 30 days, per currency. Null until loaded (or when that call failed). */
  committed: InstallmentCommitted[] | null;
  status: InstallmentLoadStatus;
  /** The account the current `plans` belong to. */
  loadedAccountId: string | null;
  loadPlans: () => Promise<void>;
  /** One plan, fetched fresh (detail screen) and merged into the list. */
  fetchPlan: (id: string) => Promise<InstallmentPlan>;
  createPlan: (input: CreateInstallmentPlanInput) => Promise<InstallmentPlan>;
  /** Pays the lowest pending payment of the plan, dated today on the device's calendar. */
  payPayment: (planId: string, paymentId: string, expenseId?: string) => Promise<InstallmentPlan>;
  cancelPlan: (planId: string) => Promise<void>;
  /** Pays every pending payment with one expense. */
  payOff: (planId: string, input: PayOffInstallmentInput) => Promise<InstallmentPlan>;
  /** Ties already recorded expenses to payments of the plan. */
  linkExpenses: (planId: string, links: { paymentId: string; expenseId: string }[]) => Promise<InstallmentPlan>;
  updatePlan: (planId: string, input: UpdateInstallmentPlanInput) => Promise<InstallmentPlan>;
  /** Returns a paid payment to unpaid, deleting its booked expense when `removeExpense`. */
  undoPayment: (planId: string, paymentId: string, removeExpense: boolean) => Promise<InstallmentPlan>;
  /** Cleared by `accountStore` on every account switch and on sign-out. */
  reset: () => void;
}

const currentAccountId = () => useAccountStore.getState().currentAccountId;

function upsert(plans: InstallmentPlan[], plan: InstallmentPlan): InstallmentPlan[] {
  const i = plans.findIndex((p) => p.id === plan.id);
  if (i === -1) return [plan, ...plans];
  const next = plans.slice();
  next[i] = plan;
  return next;
}

export const useInstallmentStore = create<InstallmentState>((set, get) => {
  /** Refreshes the committed figure; a failure leaves it null (the card just hides the line). */
  const loadCommitted = async (accountId: string | null) => {
    const { from, to } = committedRange(new Date());
    try {
      const committed = await api.getInstallmentsCommitted(from, to);
      if (currentAccountId() === accountId) set({ committed });
    } catch (e) {
      console.warn('[installments] committed load failed', e);
    }
  };

  /**
   * May an answer requested for `accountId` go into `plans`? Not after an account switch. A null
   * `loadedAccountId` means the list was never loaded (the detail screen opened directly), not that
   * it belongs to someone else: every switch clears `plans` through `reset`.
   */
  const canMerge = (accountId: string | null) => {
    const { loadedAccountId } = get();
    return currentAccountId() === accountId && (loadedAccountId === null || loadedAccountId === accountId);
  };

  /** Merges a plan a write returned, unless the account changed while it was in flight. */
  const applyWrite = async (request: () => Promise<InstallmentPlan>) => {
    const accountId = currentAccountId();
    const plan = await request();
    if (canMerge(accountId)) {
      set((s) => ({ plans: upsert(s.plans, plan) }));
      void loadCommitted(accountId);
    }
    return plan;
  };

  return {
    plans: [],
    committed: null,
    status: 'idle',
    loadedAccountId: null,

    loadPlans: async () => {
      const accountId = currentAccountId();
      if (!accountId) return;
      // A reload of the same account keeps the list on screen; another account's list never shows.
      set((s) => (s.loadedAccountId === accountId ? { status: s.status === 'ready' ? 'ready' : 'loading' } : {
        plans: [],
        committed: null,
        status: 'loading',
        loadedAccountId: accountId,
      }));
      try {
        const plans = await api.getInstallmentPlans();
        // The account switched while this was in flight: drop the stale answer.
        if (currentAccountId() !== accountId) return;
        set({ plans, status: 'ready', loadedAccountId: accountId });
      } catch (e) {
        console.warn('[installments] load failed', e);
        if (currentAccountId() !== accountId) return;
        // Keep a list already shown for this account; only a first load reads as an error.
        set((s) => (s.status === 'ready' && s.loadedAccountId === accountId ? {} : { status: 'error' }));
      }
      void loadCommitted(accountId);
    },

    fetchPlan: async (id) => {
      const accountId = currentAccountId();
      const plan = await api.getInstallmentPlan(id);
      if (canMerge(accountId)) {
        set((s) => ({ plans: upsert(s.plans, plan) }));
      }
      return plan;
    },

    createPlan: async (input) => {
      const accountId = currentAccountId();
      const plan = await api.createInstallmentPlan(input);
      if (currentAccountId() === accountId) {
        set((s) => ({
          plans: s.loadedAccountId === accountId ? upsert(s.plans, plan) : [plan],
          loadedAccountId: accountId,
          status: 'ready',
        }));
        void loadCommitted(accountId);
      }
      return plan;
    },

    payPayment: async (planId, paymentId, expenseId) => {
      const accountId = currentAccountId();
      // The device's calendar day, not the server's UTC one (a late-evening payment in UTC-5).
      const plan = await api.payInstallment(planId, paymentId, toDateInputValue(new Date()), expenseId);
      if (currentAccountId() === accountId) {
        set((s) => ({ plans: upsert(s.plans, plan) }));
        void loadCommitted(accountId);
      }
      return plan;
    },

    cancelPlan: async (planId) => {
      const accountId = currentAccountId();
      await api.cancelInstallmentPlan(planId);
      if (currentAccountId() !== accountId) return;
      // DELETE returns no body: re-read the plan so the skipped payments show.
      try {
        await get().fetchPlan(planId);
      } catch {
        set((s) => ({
          plans: s.plans.map((p) => (p.id === planId ? { ...p, status: 'cancelled' as const, nextDueDate: null } : p)),
        }));
      }
      void loadCommitted(accountId);
    },

    payOff: (planId, input) => applyWrite(() => api.payOffInstallmentPlan(planId, input)),

    linkExpenses: (planId, links) => applyWrite(() => api.linkInstallmentExpenses(planId, links)),

    updatePlan: (planId, input) => applyWrite(() => api.updateInstallmentPlan(planId, input)),

    undoPayment: (planId, paymentId, removeExpense) =>
      applyWrite(() => api.undoInstallmentPayment(planId, paymentId, removeExpense)),

    reset: () => set({ plans: [], committed: null, status: 'idle', loadedAccountId: null }),
  };
});
