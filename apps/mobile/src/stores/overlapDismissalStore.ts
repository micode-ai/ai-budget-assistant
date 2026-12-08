import { create } from 'zustand';
import { MMKV } from 'react-native-mmkv';

const mmkv = new MMKV({ id: 'subscription-overlap' });
const KEY = 'dismissed';

function read(): Set<string> {
  try {
    const p: unknown = JSON.parse(mmkv.getString(KEY) ?? '[]');
    return new Set(Array.isArray(p) ? p.filter((v): v is string => typeof v === 'string') : []);
  } catch {
    return new Set();
  }
}

interface State {
  /** Overlap group keys the user dismissed, per device. */
  dismissed: Set<string>;
  dismiss: (key: string) => void;
  reset: () => void;
}

export const useOverlapDismissalStore = create<State>((set, get) => ({
  dismissed: read(),
  dismiss(key) {
    const next = new Set(get().dismissed).add(key);
    mmkv.set(KEY, JSON.stringify([...next]));
    set({ dismissed: next });
  },
  reset() {
    mmkv.delete(KEY);
    set({ dismissed: new Set() });
  },
}));
