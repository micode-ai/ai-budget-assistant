import { FOR_YOU_GAP_DAYS, FOR_YOU_SNOOZE_DAYS } from './forYouConstants';

/** Dates are 'YYYY-MM-DD' in the local calendar. */
export interface ForYouState {
  currentRuleId: string | null;
  snoozedUntil: Record<string, string>;
  lastEndedOn: string | null;
}

export const EMPTY_FOR_YOU_STATE: ForYouState = { currentRuleId: null, snoozedUntil: {}, lastEndedOn: null };

/** `available` = visible and not Pro-for-free. */
export interface ForYouCandidate {
  ruleId: string;
  triggered: boolean;
  available: boolean;
  used: boolean;
}

/** Local-calendar arithmetic; never goes through UTC. */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  const dt = new Date(y, m - 1, d + n);
  const p = (x: number) => String(x).padStart(2, '0');
  return `${dt.getFullYear()}-${p(dt.getMonth() + 1)}-${p(dt.getDate())}`;
}

export function resolveForYou(
  initial: ForYouState,
  candidates: readonly ForYouCandidate[],
  today: string,
): { showRuleId: string | null; next: ForYouState } {
  let state = initial;
  const find = (id: string) => candidates.find((c) => c.ruleId === id);
  const eligible = (c: ForYouCandidate) =>
    c.triggered && c.available && !c.used && !((state.snoozedUntil[c.ruleId] ?? '') >= today);

  if (state.currentRuleId) {
    const cur = find(state.currentRuleId);
    if (cur && eligible(cur)) return { showRuleId: cur.ruleId, next: state };
    if (cur && cur.used) {
      return { showRuleId: null, next: { ...state, currentRuleId: null, lastEndedOn: today } };
    }
    state = { ...state, currentRuleId: null };
  }
  if (state.lastEndedOn && today < addDays(state.lastEndedOn, FOR_YOU_GAP_DAYS)) {
    return { showRuleId: null, next: state };
  }
  const first = candidates.find(eligible);
  if (!first) return { showRuleId: null, next: state };
  return { showRuleId: first.ruleId, next: { ...state, currentRuleId: first.ruleId } };
}

export function snoozeForYou(state: ForYouState, ruleId: string, today: string): ForYouState {
  return {
    currentRuleId: null,
    snoozedUntil: { ...state.snoozedUntil, [ruleId]: addDays(today, FOR_YOU_SNOOZE_DAYS) },
    lastEndedOn: today,
  };
}
