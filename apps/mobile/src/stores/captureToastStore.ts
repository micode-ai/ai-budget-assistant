import { create } from 'zustand';

export interface CapturedToast {
  expenseId: string;
  accountId: string;
  label: string;
}

interface CaptureToastState {
  /** The newest capture not yet seen, and how many there are with it. */
  last: CapturedToast | null;
  count: number;
  add: (toast: CapturedToast) => void;
  clear: () => void;
}

/** Captures waiting to be shown in the app (ABA-1127). Memory only: the expenses themselves are saved. */
export const useCaptureToastStore = create<CaptureToastState>((set) => ({
  last: null,
  count: 0,
  add: (toast) => set((s) => ({ last: toast, count: s.count + 1 })),
  clear: () => set({ last: null, count: 0 }),
}));
