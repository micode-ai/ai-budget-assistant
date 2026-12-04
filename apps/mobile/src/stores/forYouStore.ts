import { create } from 'zustand';
import { MMKV } from 'react-native-mmkv';
import { EMPTY_FOR_YOU_STATE, type ForYouState } from '../features/forYou/selectForYou';

const mmkv = new MMKV({ id: 'for-you' });
const KEY = 'state';
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isDay = (v: unknown): v is string => typeof v === 'string' && DAY.test(v);

/** Pure so the parse is testable without MMKV. Anything unreadable resolves to empty. */
export function resolveForYouState(read: (key: string) => string | undefined): ForYouState {
  const raw = read(KEY);
  if (!raw) return EMPTY_FOR_YOU_STATE;
  try {
    const p: unknown = JSON.parse(raw);
    if (!p || typeof p !== 'object' || Array.isArray(p)) return EMPTY_FOR_YOU_STATE;
    const o = p as Record<string, unknown>;
    const snoozedUntil: Record<string, string> = {};
    if (o.snoozedUntil && typeof o.snoozedUntil === 'object' && !Array.isArray(o.snoozedUntil)) {
      for (const [id, d] of Object.entries(o.snoozedUntil as Record<string, unknown>)) {
        if (isDay(d)) snoozedUntil[id] = d;
      }
    }
    return {
      currentRuleId: typeof o.currentRuleId === 'string' ? o.currentRuleId : null,
      snoozedUntil,
      lastEndedOn: isDay(o.lastEndedOn) ? o.lastEndedOn : null,
    };
  } catch {
    return EMPTY_FOR_YOU_STATE;
  }
}

function same(a: ForYouState, b: ForYouState): boolean {
  if (a.currentRuleId !== b.currentRuleId || a.lastEndedOn !== b.lastEndedOn) return false;
  const ak = Object.keys(a.snoozedUntil);
  if (ak.length !== Object.keys(b.snoozedUntil).length) return false;
  return ak.every((k) => a.snoozedUntil[k] === b.snoozedUntil[k]);
}

interface ForYouStoreState {
  state: ForYouState;
  setState: (next: ForYouState) => void;
  /** Called on sign-out. Nothing here leaves the device. */
  reset: () => void;
}

export const useForYouStore = create<ForYouStoreState>((set, get) => ({
  state: resolveForYouState((k) => mmkv.getString(k)),
  setState: (next) => {
    if (same(get().state, next)) return;
    mmkv.set(KEY, JSON.stringify(next));
    set({ state: next });
  },
  reset: () => {
    mmkv.delete(KEY);
    set({ state: EMPTY_FOR_YOU_STATE });
  },
}));
