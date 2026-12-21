import { create } from 'zustand';
import { MMKV } from 'react-native-mmkv';

const mmkv = new MMKV({ id: 'subscription-annual-hint' });
const KEY = 'prices';

function read(): Record<string, number> {
  try {
    const p: unknown = JSON.parse(mmkv.getString(KEY) ?? '{}');
    if (!p || typeof p !== 'object') return {};
    return Object.fromEntries(
      Object.entries(p as Record<string, unknown>).filter(
        (e): e is [string, number] => typeof e[1] === 'number' && e[1] > 0,
      ),
    );
  } catch {
    return {};
  }
}

export const annualHintKey = (accountId: string, subId: string) => `${accountId}:${subId}`;

interface State {
  /** Annual prices the user typed, per device, keyed `${accountId}:${subscriptionId}`. */
  prices: Record<string, number>;
  setPrice: (accountId: string, subId: string, price: number | null) => void;
  reset: () => void;
}

export const useAnnualHintStore = create<State>((set, get) => ({
  prices: read(),
  setPrice(accountId, subId, price) {
    const next = { ...get().prices };
    const key = annualHintKey(accountId, subId);
    if (price == null) delete next[key];
    else next[key] = price;
    mmkv.set(KEY, JSON.stringify(next));
    set({ prices: next });
  },
  reset() {
    mmkv.delete(KEY);
    set({ prices: {} });
  },
}));
