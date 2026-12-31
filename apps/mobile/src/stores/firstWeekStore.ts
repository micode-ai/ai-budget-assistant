import { create } from 'zustand';
import { MMKV } from 'react-native-mmkv';
import { FIRST_WEEK_STEPS, type FirstWeekStepId } from '../features/firstWeek/firstWeekSteps';

const mmkv = new MMKV({ id: 'first-week' });
const KEY = 'progress';
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isDay = (v: unknown): v is string => typeof v === 'string' && DAY.test(v);
const ORDER = FIRST_WEEK_STEPS.map((s) => s.id);

export interface FirstWeekProgress {
  done: FirstWeekStepId[];
  dismissed: boolean;
  allSetShown: boolean;
  /** YYYY-MM-DD local day the card stopped showing. */
  endedOn: string | null;
  /** An account invitation was sent from this device. */
  partnerInvited?: boolean;
}

export const EMPTY_FIRST_WEEK_PROGRESS: FirstWeekProgress = {
  done: [],
  dismissed: false,
  allSetShown: false,
  endedOn: null,
};

/** Pure so the parse is testable without MMKV. Anything unreadable resolves to empty. */
export function resolveFirstWeekProgress(read: (key: string) => string | undefined): FirstWeekProgress {
  const raw = read(KEY);
  if (!raw) return EMPTY_FIRST_WEEK_PROGRESS;
  try {
    const p: unknown = JSON.parse(raw);
    if (!p || typeof p !== 'object' || Array.isArray(p)) return EMPTY_FIRST_WEEK_PROGRESS;
    const o = p as Record<string, unknown>;
    const done = Array.isArray(o.done) ? ORDER.filter((id) => (o.done as unknown[]).includes(id)) : [];
    return {
      done,
      dismissed: o.dismissed === true,
      allSetShown: o.allSetShown === true,
      endedOn: isDay(o.endedOn) ? o.endedOn : null,
      ...(o.partnerInvited === true ? { partnerInvited: true } : {}),
    };
  } catch {
    return EMPTY_FIRST_WEEK_PROGRESS;
  }
}

/**
 * Accounts the first-week card has already asked `goalStore` to load this session (it loads goals
 * itself when nothing on home has). Module scope, so it is cleared from `reset()` on sign-out.
 */
const goalLoadsClaimed = new Set<string>();

/** True the first time per account per session; the caller then starts the goal load. */
export function claimFirstWeekGoalLoad(accountId: string): boolean {
  if (goalLoadsClaimed.has(accountId)) return false;
  goalLoadsClaimed.add(accountId);
  return true;
}

/** A failed goal load gives its claim back, so the next home mount may try once more. */
export function releaseFirstWeekGoalLoad(accountId: string): void {
  goalLoadsClaimed.delete(accountId);
}

interface FirstWeekStoreState {
  progress: FirstWeekProgress;
  recordDone: (ids: readonly FirstWeekStepId[]) => void;
  dismiss: (today: string) => void;
  markAllSetShown: (today: string) => void;
  /** Sets `endedOn` only the first time. */
  markEnded: (today: string) => void;
  markPartnerInvited: () => void;
  /** Called on sign-out. Nothing here leaves the device. */
  reset: () => void;
}

export const useFirstWeekStore = create<FirstWeekStoreState>((set, get) => {
  const commit = (next: FirstWeekProgress) => {
    mmkv.set(KEY, JSON.stringify(next));
    set({ progress: next });
  };
  return {
    progress: resolveFirstWeekProgress((k) => mmkv.getString(k)),
    recordDone: (ids) => {
      const cur = get().progress;
      const merged = ORDER.filter((id) => cur.done.includes(id) || ids.includes(id));
      if (merged.length === cur.done.length) return;
      commit({ ...cur, done: merged });
    },
    dismiss: (today) => {
      const cur = get().progress;
      commit({ ...cur, dismissed: true, endedOn: cur.endedOn ?? today });
    },
    markAllSetShown: (today) => {
      const cur = get().progress;
      commit({ ...cur, allSetShown: true, endedOn: cur.endedOn ?? today });
    },
    markEnded: (today) => {
      const cur = get().progress;
      if (cur.endedOn) return;
      commit({ ...cur, endedOn: today });
    },
    markPartnerInvited: () => {
      const cur = get().progress;
      if (!cur.partnerInvited) commit({ ...cur, partnerInvited: true });
    },
    reset: () => {
      goalLoadsClaimed.clear();
      mmkv.delete(KEY);
      set({ progress: EMPTY_FIRST_WEEK_PROGRESS });
    },
  };
});
