/**
 * Pure gates in front of `resolveForYou`: when the "For you" slot may do anything at all, when the
 * data it reads counts as loaded, and what it shows meanwhile. Spec: a pick is never made, or
 * persisted, from a not-yet-loaded store; while not picking the stored state is left untouched.
 */
import { SEEDED_PROBES, type UsageProbe } from '../catalog/featureRegistry';
import { resolveForYou, type ForYouCandidate, type ForYouState } from './selectForYou';

/**
 * Widget shown, data ready (web dashboard readiness), no What's New spotlight this session, and the
 * first-week card allows it (`forYouAllowedByFirstWeek`; absent = allowed).
 */
export function forYouActive(a: {
  enabled: boolean;
  ready: boolean;
  whatsNewShown: boolean;
  firstWeekAllows?: boolean;
}): boolean {
  return a.enabled && a.ready && !a.whatsNewShown && a.firstWeekAllows !== false;
}

/** Probes answered by the expense/income stores, which `hydrateTransactions` fills. */
const TRANSACTION_PROBES: ReadonlySet<UsageProbe> = new Set<UsageProbe>([
  'expenses',
  'receiptExpenses',
  'voiceExpenses',
  'incomes',
  'multiCurrencyExpenses',
  'recurringExpenses',
]);

export interface ForYouLoadState {
  accountId: string | null;
  /** `useHydrationStore.hydratedAccountId`. */
  transactionsHydratedFor: string | null;
  /** `useDebtStore.loadedAccountId`. */
  debtsLoadedFor: string | null;
  /** `useFeatureUsageState(...).seedsSettled`. */
  seedsSettled: Partial<Record<UsageProbe, boolean>>;
  /**
   * `installmentStore.loadedAccountId`, but only while its `status === 'ready'` (else `null`).
   * The store stamps `loadedAccountId` when a load STARTS, so the installments seed reads "done"
   * while the request is still in flight and the probe would answer "no plans" from an empty list.
   */
  installmentsReadyFor: string | null;
}

/**
 * Has every probe the rules read answered for the CURRENT account. Transactions must have been
 * hydrated for it in every case (the condition and month-end rules would otherwise be picked
 * before the probe rules could fire, and the selector never reshuffles). A probe with no known
 * readiness signal never counts as settled — a new rule on such a probe stays silent rather than
 * suggesting from an empty store.
 */
export function forYouSettled(probes: readonly UsageProbe[], s: ForYouLoadState): boolean {
  if (!s.accountId || s.transactionsHydratedFor !== s.accountId) return false;
  return probes.every((p) => {
    if (TRANSACTION_PROBES.has(p)) return true;
    if (p === 'installments') return s.seedsSettled[p] === true && s.installmentsReadyFor === s.accountId;
    if ((SEEDED_PROBES as readonly UsageProbe[]).includes(p)) return s.seedsSettled[p] === true;
    if (p === 'debts') return s.debtsLoadedFor === s.accountId;
    return false;
  });
}

/** A candidate whose feature cannot be opened from here (`featureHref` null) is not offered. */
export function markUnopenable(
  candidates: readonly ForYouCandidate[],
  isOpenable: (ruleId: string) => boolean,
): ForYouCandidate[] {
  return candidates.map((c) => (c.available && !isOpenable(c.ruleId) ? { ...c, available: false } : c));
}

export interface ForYouDecision {
  showRuleId: string | null;
  /** The state to persist, or `null` = write nothing. */
  next: ForYouState | null;
}

const NOTHING: ForYouDecision = { showRuleId: null, next: null };

/**
 * - inactive → nothing shown, nothing written.
 * - active but not settled → no pick and no write; the stored current suggestion keeps showing
 *   if its feature is still available and not known to be used (so a refresh or an account
 *   switch does not blink the card away).
 * - settled → `resolveForYou`.
 */
export function decideForYou(a: {
  active: boolean;
  settled: boolean;
  candidates: readonly ForYouCandidate[] | null;
  stored: ForYouState;
  today: string;
}): ForYouDecision {
  if (!a.active || !a.candidates) return NOTHING;
  if (!a.settled) {
    const id = a.stored.currentRuleId;
    const cur = id ? a.candidates.find((c) => c.ruleId === id) : undefined;
    return { showRuleId: cur && cur.available && !cur.used ? cur.ruleId : null, next: null };
  }
  return resolveForYou(a.stored, a.candidates, a.today);
}
