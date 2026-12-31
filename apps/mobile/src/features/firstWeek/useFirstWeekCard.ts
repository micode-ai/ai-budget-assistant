import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { useFeatureContext, useFeatureUsageState } from '../catalog/useFeatureContext';
import type { UsageProbe } from '../catalog/featureRegistry';
import { budgetsLoadedAccount } from '../plan/planLoader';
import { useAuthStore } from '../../stores/authStore';
import { useAccountStore } from '../../stores/accountStore';
import { useWhatsNewStore } from '../../stores/whatsNewStore';
import { useHydrationStore } from '../../stores/hydrateTransactions';
import { useExpenseStore } from '../../stores/expenseStore';
import { useIncomeStore } from '../../stores/incomeStore';
import { useWalletStore } from '../../stores/walletStore';
import { useBudgetStore } from '../../stores/budgetStore';
import { useGoalStore } from '../../stores/goalStore';
import { useFeatureVisitStore } from '../../stores/featureVisitStore';
import { claimFirstWeekGoalLoad, releaseFirstWeekGoalLoad, useFirstWeekStore } from '../../stores/firstWeekStore';
import { toDateInputValue } from '../../utils/dateInput';
import { resolveFirstWeekCard, stepsToRecord, type FirstWeekCardState } from './firstWeekCard';
import {
  firstWeekProbesSettled,
  firstWeekWalletDone,
  firstWeekWindowEndedOn,
  keepAllSetHold,
  type AllSetHold,
} from './firstWeekReadiness';
import { FIRST_WEEK_STEPS, type FirstWeekOpenId } from './firstWeekSteps';
import { partnerInviteRoute, showPartnerInvite } from './partnerInvite';
import { openFirstWeekStep } from './openFirstWeekStep';
import { isDemoAccountId } from '../demo/demoAccount';

const IS_WEB = Platform.OS === 'web';
const PROBES: readonly UsageProbe[] = FIRST_WEEK_STEPS.map((s) => s.probe);
const NO_PROBES: readonly UsageProbe[] = [];
const HIDDEN: FirstWeekCardState = { kind: 'hidden' };

export interface FirstWeekCard {
  state: FirstWeekCardState;
  /** Draw the "invite your partner" line under the steps. */
  partner: boolean;
  /** Opens the step's create screen through `via` (router push on phone, dialog action on desktop). */
  open: (id: FirstWeekOpenId, via: (route: string) => void) => void;
  dismiss: () => void;
}

/**
 * The home first-week card. Called ONCE per dashboard (`DashboardMobile` / `DashboardDesktop`, only
 * one of which is mounted) and passed down, like `useForYouSuggestion`, so there is a single writer.
 *
 * Idle — hidden, no probe, no load, no write — while `enabled` is false, a What's New spotlight
 * was shown this session, or the current account is the sample-data (demo) account. Otherwise:
 * - decides the card with the pure `resolveFirstWeekCard`, from probes settled for the CURRENT
 *   account only (`firstWeekProbesSettled`);
 * - writes ticks (`stepsToRecord`) only while the card is shown;
 * - the first time it resolves to "all set", stamps `allSetShown` + `endedOn` and keeps drawing the
 *   "all set" line for the rest of this mount (the stamp itself hides the card on the next mount);
 * - when the seven days ran out without a ✕, stamps `endedOn` with the day they ran out, once;
 * - loads the goal store itself, once per account per session, if nothing on home has.
 * All writes happen from effects, never during render.
 */
export function useFirstWeekCard({ enabled }: { enabled: boolean }): FirstWeekCard {
  const whatsNewShown = useWhatsNewStore((s) => s.shownThisSession);
  // The sample-data account is seeded with rows that would tick steps: idle there, record nothing.
  const isDemoAccount = useAccountStore((s) => isDemoAccountId(s.currentAccountId));
  const active = enabled && !whatsNewShown && !isDemoAccount;

  const { visible, currentAccountId } = useFeatureContext({ probeFlags: false });
  const accountId = active ? currentAccountId : null;
  const { answers: catalogProbes } = useFeatureUsageState(active ? PROBES : NO_PROBES, accountId);

  // The SERVER registration date (`GET /users/me`), never `user.createdAt` — that one is built on the
  // device at sign-in, so it would put every user who signed in this week into their "first week".
  const registeredAt = useAuthStore((s) => (active ? s.user?.registeredAt ?? null : null));
  const canEdit = useAccountStore((s) => s.canEdit());
  const transactionsHydratedFor = useHydrationStore((s) => (active ? s.hydratedAccountId : null));
  const expensePullFor = useExpenseStore((s) => (active && s.lastPullAt !== null ? s.lastPullAccountId : null));
  const incomePullFor = useIncomeStore((s) => (active && s.lastPullAt !== null ? s.lastPullAccountId : null));
  const walletPullFor = useWalletStore((s) => (active && s.lastPullAt !== null ? s.lastPullAccountId : null));
  const walletLocalFor = useWalletStore((s) => (active ? s.localLoadedAccountId : null));
  const walletBalances = useWalletStore((s) => s.walletBalances);
  const adjustmentTotals = useWalletStore((s) => s.adjustmentTotals);
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const budgetsLoadedFor = useBudgetStore((s) =>
    accountId ? budgetsLoadedAccount(IS_WEB, accountId, s) : null,
  );
  const goalsLoadedFor = useGoalStore((s) => (active ? s.loadedAccountId : null));
  const progress = useFirstWeekStore((s) => s.progress);

  const now = new Date();
  const today = toDateInputValue(now);

  const visibleIds = useMemo(() => new Set(visible.map((e) => e.id)), [visible]);
  const settled = useMemo(
    () =>
      firstWeekProbesSettled({
        accountId,
        isWeb: IS_WEB,
        transactionsHydratedFor,
        expensePullFor,
        incomePullFor,
        walletPullFor,
        walletLocalFor,
        budgetsLoadedFor,
        goalsLoadedFor,
      }),
    [accountId, transactionsHydratedFor, expensePullFor, incomePullFor, walletPullFor, walletLocalFor, budgetsLoadedFor, goalsLoadedFor],
  );
  // The wallet step has its own test: the server auto-creates zero-amount balance rows after any
  // transaction, so the catalog's "a live row exists" probe would tick it unasked.
  const walletDone = active && firstWeekWalletDone({ accountId, walletBalances, adjustmentTotals });
  const probes = useMemo(
    () => ({ ...catalogProbes, walletBalances: walletDone }),
    [catalogProbes, walletDone],
  );

  const resolved = useMemo<FirstWeekCardState>(() => {
    if (!active) return HIDDEN;
    return resolveFirstWeekCard({
      registeredAt,
      isDemoAccount,
      now: new Date(),
      canEdit,
      visibleFeatureIds: visibleIds,
      probes,
      settled,
      progress,
    });
    // `today` stands for `now` (a fresh Date per render would defeat the memo).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, registeredAt, isDemoAccount, canEdit, visibleIds, probes, settled, progress, today]);

  // "All set" is drawn for the rest of the mount that first resolved it (its stamp hides it after),
  // for the same user and account only, and only while that account can be edited.
  const [allSetHold, setAllSetHold] = useState<AllSetHold | null>(null);
  const heldAllSet = keepAllSetHold(allSetHold, { accountId: currentAccountId, userId, canEdit });
  // A hold that no longer applies (account/user/role changed) is cleared, so it cannot come back
  // after A→B→A nor block capturing a later account's all-set.
  useEffect(() => {
    if (allSetHold && !heldAllSet) setAllSetHold(null);
  }, [allSetHold, heldAllSet]);
  const state: FirstWeekCardState = !active ? HIDDEN : heldAllSet ?? resolved;

  // Ticks: only while the card is shown, only from settled probes (enforced by the model).
  useEffect(() => {
    if (resolved.kind === 'hidden') return;
    const ids = stepsToRecord(resolved, useFirstWeekStore.getState().progress);
    if (ids.length > 0) useFirstWeekStore.getState().recordDone(ids);
  }, [resolved]);

  // The stamp lands when THIS hook first sees "all set", which may be while the user is on another
  // screen: home stays mounted under pushed screens, so finishing the last step there resolves it
  // here and the user may never see the line drawn. Accepted — the card's job is done either way,
  // and re-showing it on the next mount would mean keeping a "seen" flag tied to render.
  useEffect(() => {
    if (resolved.kind !== 'allSet' || allSetHold) return;
    setAllSetHold({ state: resolved, accountId: currentAccountId, userId });
    const day = toDateInputValue(new Date());
    const store = useFirstWeekStore.getState();
    store.markAllSetShown(day);
    store.markEnded(day);
  }, [resolved, allSetHold, currentAccountId, userId]);

  // The window ran out without a ✕: "For you" resumes the day after it ran out.
  const windowEndedOn = active ? firstWeekWindowEndedOn(registeredAt, now, progress) : null;
  useEffect(() => {
    if (windowEndedOn) useFirstWeekStore.getState().markEnded(windowEndedOn);
  }, [windowEndedOn]);

  // Goals are not loaded by home; load them once per account per session if nothing else has.
  const goalsLoading = useGoalStore((s) => active && s.isLoading);
  const cardShown = resolved.kind !== 'hidden';
  const goalTriedThisMount = useRef(new Set<string>());
  useEffect(() => {
    if (!cardShown || !accountId || goalsLoading) return;
    if (goalsLoadedFor === accountId || !visibleIds.has('goals')) return;
    // One attempt per account per mount; a failure releases the session claim for the next mount
    // (retrying in this mount would loop, as the effect re-runs when loading ends).
    if (goalTriedThisMount.current.has(accountId) || !claimFirstWeekGoalLoad(accountId)) return;
    goalTriedThisMount.current.add(accountId);
    void useGoalStore
      .getState()
      .loadGoals()
      .then(() => {
        const g = useGoalStore.getState();
        if (g.errorAccountId === accountId && g.loadedAccountId !== accountId) releaseFirstWeekGoalLoad(accountId);
      });
  }, [cardShown, accountId, goalsLoading, goalsLoadedFor, visibleIds]);

  const accounts = useAccountStore((s) => s.accounts);
  const partner = state.kind === 'steps' && showPartnerInvite(accounts, progress.partnerInvited === true);

  const open = useCallback((id: FirstWeekOpenId, via: (route: string) => void) => {
    if (id === 'partner') {
      const s = useAccountStore.getState();
      useFeatureVisitStore.getState().markVisited(['invite-members']);
      via(partnerInviteRoute(s.accounts, s.currentAccountId));
      return;
    }
    const step = FIRST_WEEK_STEPS.find((s) => s.id === id);
    if (!step) return;
    openFirstWeekStep(step, {
      markVisited: (featureId) => useFeatureVisitStore.getState().markVisited([featureId]),
      via,
    });
  }, []);

  const dismiss = useCallback(() => {
    setAllSetHold(null);
    useFirstWeekStore.getState().dismiss(toDateInputValue(new Date()));
  }, []);

  return useMemo(() => ({ state, partner, open, dismiss }), [state, partner, open, dismiss]);
}
