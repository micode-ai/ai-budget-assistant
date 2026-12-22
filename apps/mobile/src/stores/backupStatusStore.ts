import { create } from 'zustand';
import { MMKV } from 'react-native-mmkv';
import type { BackupStatusResponse } from '@budget/shared-types';
import { api } from '@/services/api';
import { useAccountStore } from '@/stores/accountStore';
import { isDemoAccountId } from '@/features/demo/demoAccount';

const mmkv = new MMKV({ id: 'backup-reminder' });
const KEY = 'dismissedAt';

function readDismissed(): Record<string, number> {
  try {
    const parsed: unknown = JSON.parse(mmkv.getString(KEY) ?? '{}');
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

interface State {
  /** Keyed by account, so one account's answer is never shown for another. */
  byAccount: Record<string, BackupStatusResponse>;
  /** Epoch ms of the last card dismissal per account, per device. */
  dismissedAt: Record<string, number>;
  /** A failed load keeps what was there: nothing is drawn for an account never loaded. */
  load: (accountId: string) => Promise<void>;
  dismiss: (accountId: string) => void;
  reset: () => void;
}

/** Bumped on reset so a response still in flight cannot write into the next session. */
let session = 0;

export const useBackupStatusStore = create<State>((set, get) => ({
  byAccount: {},
  dismissedAt: readDismissed(),
  async load(accountId) {
    if (isDemoAccountId(accountId)) return;
    const startedIn = session;
    try {
      const status = await api.getBackupStatus();
      // The request carries the CURRENT account header; drop an answer that raced a switch.
      if (startedIn !== session || useAccountStore.getState().currentAccountId !== accountId) return;
      set({ byAccount: { ...get().byAccount, [accountId]: status } });
    } catch (err) {
      console.warn('Failed to load backup status', err);
    }
  },
  dismiss(accountId) {
    const next = { ...get().dismissedAt, [accountId]: Date.now() };
    mmkv.set(KEY, JSON.stringify(next));
    set({ dismissedAt: next });
  },
  reset() {
    session += 1;
    mmkv.delete(KEY);
    set({ byAccount: {}, dismissedAt: {} });
  },
}));
