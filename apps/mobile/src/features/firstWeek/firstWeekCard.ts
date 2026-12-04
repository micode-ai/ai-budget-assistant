import type { UsageProbe } from '../catalog/featureRegistry';
import type { FirstWeekProgress } from '../../stores/firstWeekStore';
import { FIRST_WEEK_DAYS, FIRST_WEEK_STEPS, type FirstWeekStepId } from './firstWeekSteps';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * True while the account is under seven days old. A missing or unreadable date is "not in the window".
 * Pass the SERVER registration date (`ClientUser.registeredAt`), never the user's `createdAt`, which
 * the app builds on the device at sign-in.
 */
export function inFirstWeek(registeredAt: string | Date | null | undefined, now: Date): boolean {
  if (!registeredAt) return false;
  const t = (registeredAt instanceof Date ? registeredAt : new Date(registeredAt)).getTime();
  if (Number.isNaN(t)) return false;
  const age = now.getTime() - t;
  // A device clock a little behind the server is tolerated; a date far in the future is not.
  return age > -DAY_MS && age < FIRST_WEEK_DAYS * DAY_MS;
}

export interface StepView {
  id: FirstWeekStepId;
  status: 'done' | 'open' | 'undecided';
}

export type FirstWeekCardState =
  | { kind: 'hidden' }
  | { kind: 'steps'; steps: StepView[] }
  | { kind: 'allSet'; steps: StepView[] };

export interface ResolveFirstWeekArgs {
  /** `ClientUser.registeredAt` — the server's date, filled only from `GET /users/me`. Absent = hidden. */
  registeredAt: string | Date | null | undefined;
  /**
   * `isDemoAccountId(currentAccountId)`: the sample-data account is seeded with expenses, incomes
   * and budgets, so its probes say nothing about what the user did. Hidden, and so records nothing.
   */
  isDemoAccount: boolean;
  now: Date;
  canEdit: boolean;
  visibleFeatureIds: ReadonlySet<string>;
  probes: Partial<Record<UsageProbe, boolean>>;
  settled: Partial<Record<UsageProbe, boolean>>;
  progress: FirstWeekProgress;
}

export function resolveFirstWeekCard(a: ResolveFirstWeekArgs): FirstWeekCardState {
  if (!a.canEdit || a.isDemoAccount || a.progress.dismissed || a.progress.allSetShown) return { kind: 'hidden' };
  if (!inFirstWeek(a.registeredAt, a.now)) return { kind: 'hidden' };
  const steps: StepView[] = FIRST_WEEK_STEPS.filter((s) => a.visibleFeatureIds.has(s.featureId)).map((s) => {
    const settled = a.settled[s.probe] === true;
    let status: StepView['status'];
    if (a.progress.done.includes(s.id) || (settled && a.probes[s.probe] === true)) status = 'done';
    else if (settled) status = 'open';
    else status = 'undecided';
    return { id: s.id, status };
  });
  if (steps.length === 0) return { kind: 'hidden' };
  if (steps.every((s) => s.status === 'done')) return { kind: 'allSet', steps };
  return { kind: 'steps', steps };
}

/** Steps the probes prove done that the progress record does not hold yet, in step order. */
export function stepsToRecord(state: FirstWeekCardState, progress: FirstWeekProgress): FirstWeekStepId[] {
  if (state.kind === 'hidden') return [];
  return state.steps.filter((s) => s.status === 'done' && !progress.done.includes(s.id)).map((s) => s.id);
}
