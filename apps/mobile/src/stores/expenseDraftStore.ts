import { create } from 'zustand';
import { MMKV } from 'react-native-mmkv';
import { parseExpenseDraft, type ExpenseDraft } from '@/features/expenses/expenseDraft';

const mmkv = new MMKV({ id: 'expense-draft-storage' });

/** One draft per user and account. */
export function expenseDraftScopeKey(userId?: string | null, accountId?: string | null): string | null {
  return userId && accountId ? `${userId}:${accountId}` : null;
}

interface ExpenseDraftState {
  /** The draft of the scope last passed to `setScope`. */
  draft: ExpenseDraft | null;
  scopeKey: string | null;
  setScope: (key: string | null) => void;
  read: (key: string) => ExpenseDraft | null;
  write: (key: string, draft: ExpenseDraft) => void;
  remove: (key: string) => void;
  /** Account switch and logout: every draft on the device goes. */
  clearAll: () => void;
}

export const useExpenseDraftStore = create<ExpenseDraftState>()((set, get) => ({
  draft: null,
  scopeKey: null,

  setScope: (key) => set({ scopeKey: key, draft: key ? get().read(key) : null }),

  read: (key) => {
    const raw = mmkv.getString(key);
    const draft = parseExpenseDraft(raw, Date.now());
    // Expired or unreadable rows do not stay on the device.
    if (raw && !draft) mmkv.delete(key);
    return draft;
  },

  write: (key, draft) => {
    mmkv.set(key, JSON.stringify(draft));
    if (get().scopeKey === key) set({ draft });
  },

  remove: (key) => {
    mmkv.delete(key);
    if (get().scopeKey === key) set({ draft: null });
  },

  clearAll: () => {
    mmkv.clearAll();
    set({ draft: null, scopeKey: null });
  },
}));
