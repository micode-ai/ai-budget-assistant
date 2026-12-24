import { create } from 'zustand';
import { api } from '@/services/api';

/**
 * Which of the caller's incomes have a payslip or invoice attached (the paperclip mark).
 * Online-only: nothing is stored on the device, and a failed load shows no mark.
 */
interface State {
  accountId: string | null;
  ids: ReadonlySet<string>;
  load: (accountId: string) => Promise<void>;
  setMark: (accountId: string, refs: string[], marked: boolean) => void;
  reset: () => void;
}

/** Bumped by `reset`, so a load that outlives an account switch is dropped. */
let generation = 0;

export const useIncomeDocumentMarksStore = create<State>()((set, get) => ({
  accountId: null,
  ids: new Set<string>(),
  load: async (accountId) => {
    const asked = generation;
    try {
      const { incomeIds } = await api.getIncomeDocumentMarks();
      if (asked !== generation) return;
      set({ accountId, ids: new Set(incomeIds) });
    } catch (e) {
      console.warn('[incomeDocumentMarks] load failed', e);
    }
  },
  setMark: (accountId, refs, marked) => {
    const next = new Set(get().accountId === accountId ? get().ids : []);
    for (const ref of refs) {
      if (marked) next.add(ref);
      else next.delete(ref);
    }
    set({ accountId, ids: next });
  },
  reset: () => {
    generation += 1;
    set({ accountId: null, ids: new Set<string>() });
  },
}));
