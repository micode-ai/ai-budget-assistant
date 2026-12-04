import { create } from 'zustand';
import { MMKV } from 'react-native-mmkv';

const mmkv = new MMKV({ id: 'feature-visits' });
const KEY = 'visited';

/**
 * Pure so the parse can be tested without MMKV. Anything unreadable resolves to an empty ledger
 * (every feature reads "not tried yet", the safe direction).
 */
export function resolveVisited(read: (key: string) => string | undefined): Record<string, string> {
  const raw = read(KEY);
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, string> = {};
    for (const [id, date] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof date === 'string') out[id] = date;
    }
    return out;
  } catch {
    return {};
  }
}

function localDate(now: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

interface FeatureVisitState {
  /** feature id -> YYYY-MM-DD of the FIRST visit. A set with a date, never a count. */
  visited: Record<string, string>;
  markVisited: (ids: string[]) => void;
  /** Called on sign-out. The ledger never leaves the device. */
  reset: () => void;
}

export const useFeatureVisitStore = create<FeatureVisitState>((set, get) => ({
  visited: resolveVisited((k) => mmkv.getString(k)),
  markVisited: (ids) => {
    const current = get().visited;
    const fresh = ids.filter((id) => !(id in current));
    if (fresh.length === 0) return;
    const today = localDate(new Date());
    const next = { ...current };
    for (const id of fresh) next[id] = today;
    mmkv.set(KEY, JSON.stringify(next));
    set({ visited: next });
  },
  reset: () => {
    mmkv.delete(KEY);
    set({ visited: {} });
  },
}));
