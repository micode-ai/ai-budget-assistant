/**
 * Pure readiness rules for the first-week card, and the gate it puts in front of "For you".
 *
 * A step may be drawn "open" (not done) only once its data has answered for the CURRENT account —
 * a load that landed for another account, or has not landed yet, leaves the step undecided. Every
 * input here is the account the evidence belongs to, compared with `accountId`, so an account
 * switch can neither tick nor untick a step from the previous account's stores.
 */
import type { UsageProbe } from '../catalog/featureRegistry';
import type { FirstWeekProgress } from '../../stores/firstWeekStore';
import { toDateInputValue } from '../../utils/dateInput';
import { FIRST_WEEK_DAYS } from './firstWeekSteps';
import type { FirstWeekCardState } from './firstWeekCard';

const DAY_MS = 24 * 60 * 60 * 1000;

export interface FirstWeekLoadState {
  accountId: string | null;
  /** `Platform.OS === 'web'`, passed in to keep this module platform-free. */
  isWeb: boolean;
  /** `useHydrationStore.hydratedAccountId`. */
  transactionsHydratedFor: string | null;
  /** Web: the account of `expenseStore`'s last successful pull (`lastPullAccountId` when `lastPullAt` is set). */
  expensePullFor: string | null;
  /** Web: the same for `incomeStore`. */
  incomePullFor: string | null;
  /** Web: `walletStore.lastPullAccountId` when `lastPullAt` is set. Ignored on native. */
  walletPullFor: string | null;
  /** Native: `walletStore.localLoadedAccountId` (its SQLite read landed for that account). Ignored on web. */
  walletLocalFor: string | null;
  /** `budgetsLoadedAccount(...)` from `features/plan/planLoader.ts`. */
  budgetsLoadedFor: string | null;
  /** `goalStore.loadedAccountId`. */
  goalsLoadedFor: string | null;
}

/**
 * Which step probes have answered for the current account.
 *
 * - transactions (`expenses`, `receiptExpenses`, `incomes`): hydrated for the account; on web also
 *   a successful server pull stamped by this account (the local read there is an empty mock).
 * - `walletBalances`: web needs the wallet pull; native needs the wallet's own SQLite read for this
 *   account (`localLoadedAccountId`) — nothing orders that read after transaction hydration, and an
 *   account switch empties the wallet list first, so "transactions hydrated" is no evidence here.
 * - `budgets` / `goals`: loaded for this account.
 */
export function firstWeekProbesSettled(s: FirstWeekLoadState): Partial<Record<UsageProbe, boolean>> {
  const id = s.accountId;
  const hydrated = id !== null && s.transactionsHydratedFor === id;
  const expenses = hydrated && (!s.isWeb || s.expensePullFor === id);
  const incomes = hydrated && (!s.isWeb || s.incomePullFor === id);
  const wallet = id !== null && (s.isWeb ? hydrated && s.walletPullFor === id : s.walletLocalFor === id);
  return {
    expenses,
    receiptExpenses: expenses,
    incomes,
    walletBalances: wallet,
    budgets: id !== null && s.budgetsLoadedFor === id,
    goals: id !== null && s.goalsLoadedFor === id,
  };
}

/** The slice of a wallet balance row the wallet step reads (structurally `WalletBalance`). */
export interface WalletRowLike {
  accountId: string;
  initialAmount: number;
  isDeleted: boolean;
}

/**
 * The card's own test for "set your wallet balance" — NOT the catalog's `walletBalances` probe.
 *
 * The server creates a `wallet_balances` row with `initialAmount` 0 for every currency an account
 * moves money in (`WalletCurrencyService.ensureCurrencies`, after any expense or income write), so
 * "a live row exists" goes true without the user ever setting a balance. Done means the user put a
 * number in: a live row of THIS account with a non-zero starting amount, or a non-zero true-up
 * total (`walletStore.adjustmentTotals`, the set-balance screen's online path). `adjustmentTotals`
 * is swapped together with `walletBalances` when the wallet loads another account, so whenever the
 * wallet probe is settled for the current account both belong to it.
 */
export function firstWeekWalletDone(a: {
  accountId: string | null;
  walletBalances: readonly WalletRowLike[];
  adjustmentTotals: Readonly<Record<string, number>>;
}): boolean {
  if (!a.accountId) return false;
  if (a.walletBalances.some((w) => !w.isDeleted && w.accountId === a.accountId && Number(w.initialAmount) !== 0)) return true;
  return Object.values(a.adjustmentTotals).some((v) => typeof v === 'number' && v !== 0);
}

/**
 * "For you" stays silent while the first-week card is visible (its "all set" showing included)
 * and for the rest of the day the card ended on (✕, all-set, or window end). `today` and
 * `endedOn` are both local `YYYY-MM-DD` days.
 */
export function forYouAllowedByFirstWeek(a: { cardVisible: boolean; endedOn: string | null; today: string }): boolean {
  if (a.cardVisible) return false;
  return a.endedOn !== a.today;
}

/**
 * The local `YYYY-MM-DD` day the seven days ran out on, once they have, for a card that was neither
 * dismissed nor already ended; otherwise `null` (nothing to stamp). The stamp is the day the window
 * ended, not the day the app noticed: a user who comes back weeks later — or registered long before
 * the card existed — must not lose "For you" for the day they happen to open the app.
 */
export function firstWeekWindowEndedOn(
  registeredAt: string | Date | null | undefined,
  now: Date,
  progress: Pick<FirstWeekProgress, 'dismissed' | 'endedOn'>,
): string | null {
  if (progress.dismissed || progress.endedOn || !registeredAt) return null;
  const t = (registeredAt instanceof Date ? registeredAt : new Date(registeredAt)).getTime();
  if (Number.isNaN(t)) return null;
  const end = t + FIRST_WEEK_DAYS * DAY_MS;
  if (now.getTime() < end) return null;
  return toDateInputValue(new Date(end));
}

/** The "all set" state a mount holds on to, and whose card it was. */
export interface AllSetHold {
  state: FirstWeekCardState;
  accountId: string | null;
  userId: string | null;
}

/**
 * Whether a held "all set" line may still be drawn. It is drawn for the rest of the mount that first
 * resolved it (its persisted `allSetShown` stamp hides it on the next mount), but only for the same
 * signed-in user and account, and only while that account can still be edited — an account switch,
 * a sign-in as someone else or a viewer role drops it.
 */
export function keepAllSetHold(
  hold: AllSetHold | null,
  now: { accountId: string | null; userId: string | null; canEdit: boolean },
): FirstWeekCardState | null {
  if (!hold || !now.canEdit) return null;
  if (hold.accountId !== now.accountId || hold.userId !== now.userId) return null;
  return hold.state;
}
