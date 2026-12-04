import { useEffect, useMemo } from 'react';
import { Platform } from 'react-native';
import type { AccountType } from '@budget/shared-types';
import { useAccountStore } from '@/stores/accountStore';
import { useSubscriptionStore } from '@/stores/subscriptionStore';
import { useFeatureVisitStore } from '@/stores/featureVisitStore';
import { useInboundReceiptStore } from '@/stores/inboundReceiptStore';
import { useDeveloperAppsStore } from '@/stores/developerAppsStore';
import { useExpenseStore } from '@/stores/expenseStore';
import { useIncomeStore } from '@/stores/incomeStore';
import { useBudgetStore } from '@/stores/budgetStore';
import { useGoalStore } from '@/stores/goalStore';
import { useDebtStore } from '@/stores/debtStore';
import { useInstallmentStore } from '@/stores/installmentStore';
import { useUserSubscriptionStore } from '@/stores/userSubscriptionStore';
import { useShoppingListStore } from '@/stores/shoppingListStore';
import { useWalletStore } from '@/stores/walletStore';
import { useGroupStore } from '@/stores/groupStore';
import { visibleFeatures, type FeatureContext } from './featureConditions';
import type { FeatureEntry, UsageProbe } from './featureRegistry';
import { runUsageProbes } from './featureUsageProbes';
import {
  mergeProbeAnswers,
  pickSeedAnswers,
  pickSeedsSettled,
  startUsageSeeds,
  useUsageSeedStore,
} from './featureUsageSeeding';

const ACCOUNT_TYPES: readonly AccountType[] = ['personal', 'business', 'shared', 'investment', 'trip'];

function toAccountType(type: string | undefined): FeatureContext['accountType'] {
  return ACCOUNT_TYPES.includes(type as AccountType) ? (type as AccountType) : 'personal';
}

/**
 * Re-runs the usage probes whenever one of the stores they read changes. On web the stores fill
 * from the API after the screen mounts, so a probe run only on mount would report "not tried yet"
 * for data that arrives a second later. Only the array references are selected. With no probes
 * asked for (the home "For you" card while it is hidden) nothing is subscribed: every selector
 * returns `null`, so no store update re-renders the caller.
 */
function useProbeResults(probes: readonly UsageProbe[]): Partial<Record<UsageProbe, boolean>> {
  const on = probes.length > 0;
  const expenses = useExpenseStore((s) => (on ? s.expenses : null));
  const incomes = useIncomeStore((s) => (on ? s.incomes : null));
  const budgets = useBudgetStore((s) => (on ? s.budgets : null));
  const goals = useGoalStore((s) => (on ? s.goals : null));
  const lentDebts = useDebtStore((s) => (on ? s.lentDebts : null));
  const borrowedDebts = useDebtStore((s) => (on ? s.borrowedDebts : null));
  const plans = useInstallmentStore((s) => (on ? s.plans : null));
  const trackedSubs = useUserSubscriptionStore((s) => (on ? s.subscriptions : null));
  const shoppingItems = useShoppingListStore((s) => (on ? s.items : null));
  const shoppingLists = useShoppingListStore((s) => (on ? s.lists : null));
  const walletBalances = useWalletStore((s) => (on ? s.walletBalances : null));
  const groups = useGroupStore((s) => (on ? s.groups : null));
  const probeKey = probes.join(',');
  return useMemo(
    () => runUsageProbes(probes),
    // The store slices are the triggers; `runUsageProbes` reads them through `getState()`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      probeKey,
      expenses,
      incomes,
      budgets,
      goals,
      lentDebts,
      borrowedDebts,
      plans,
      trackedSubs,
      shoppingItems,
      shoppingLists,
      walletBalances,
      groups,
    ]
  );
}

/**
 * Seeds the probes whose stores fill only on their own screen (see `featureUsageSeeding.ts`).
 * Fire-and-forget: rendering never waits. Outcomes live in the shared `useUsageSeedStore`, keyed
 * per account, so every consumer (catalog screen, home "For you" card) sees an answer whichever of
 * them started the seed — and a late answer for the previous account is never read for the new one.
 */
function useUsageSeeds(
  probes: readonly UsageProbe[],
  accountId: string | null,
): { answers: Partial<Record<UsageProbe, boolean>>; settled: Partial<Record<UsageProbe, boolean>> } {
  const probeKey = probes.join(',');
  useEffect(() => {
    if (!accountId || probes.length === 0) return;
    void startUsageSeeds(accountId, probes, Platform.OS === 'web' ? 'web' : 'native');
    // `probeKey` stands for `probes`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId, probeKey]);

  const answers = useUsageSeedStore((s) => s.answers);
  const done = useUsageSeedStore((s) => s.done);
  return useMemo(
    () => ({ answers: pickSeedAnswers(answers, accountId, probes), settled: pickSeedsSettled(done, accountId, probes) }),
    // `probeKey` stands for `probes`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [answers, done, accountId, probeKey]
  );
}

export interface FeatureUsageState {
  /** The store probes OR'd with the seeded local answers. */
  answers: Partial<Record<UsageProbe, boolean>>;
  /** Per seeded probe asked for: its seed has finished for this account (see `useUsageSeedStore`). */
  seedsSettled: Partial<Record<UsageProbe, boolean>>;
}

/** `useFeatureUsage` plus whether each seeded probe has answered yet. */
export function useFeatureUsageState(probes: readonly UsageProbe[], accountId: string | null): FeatureUsageState {
  const storeProbes = useProbeResults(probes);
  const seeded = useUsageSeeds(probes, accountId);
  return useMemo(
    () => ({ answers: mergeProbeAnswers(storeProbes, seeded.answers), seedsSettled: seeded.settled }),
    [storeProbes, seeded]
  );
}

/**
 * The store probes plus the seeded local reads, merged: "has this feature already got data for
 * this account". Shared by the catalog screen and the home "For you" suggestion.
 */
export function useFeatureUsage(
  probes: readonly UsageProbe[],
  accountId: string | null,
): Partial<Record<UsageProbe, boolean>> {
  return useFeatureUsageState(probes, accountId).answers;
}

export interface FeatureContextResult {
  ctx: FeatureContext;
  visible: FeatureEntry[];
  isFreeTier: boolean;
  currentAccountId: string | null;
  visited: Record<string, string>;
}

/**
 * The visibility context of the feature catalog (account, role, platform, feature-flag probes)
 * and the entries visible under it, plus the tier and visit ledger the status calculation needs.
 */
export function useFeatureContext(opts: { probeFlags?: boolean } = {}): FeatureContextResult {
  // Feature-flag probes, as the settings hub runs them: a flagged tile stays hidden until its
  // probe answers "available" (offline = hidden). A caller that is idle (the hidden home "For
  // you" widget) passes `probeFlags: false` and fires no request.
  const probeFlags = opts.probeFlags ?? true;
  useEffect(() => {
    if (!probeFlags) return;
    void useInboundReceiptStore.getState().probe();
    void useDeveloperAppsStore.getState().probe();
  }, [probeFlags]);
  const inboundMail = useInboundReceiptStore((s) => s.availability === 'available');
  const publicApi = useDeveloperAppsStore((s) => s.availability === 'available');

  const canEdit = useAccountStore((s) => s.canEdit());
  const currentAccountId = useAccountStore((s) => s.currentAccountId);
  const accountTypeRaw = useAccountStore((s) => s.currentAccount()?.type);
  const accountCount = useAccountStore((s) => s.accounts.length);
  const isFreeTier = useSubscriptionStore((s) => !s.isPaid());
  const visited = useFeatureVisitStore((s) => s.visited);

  const ctx = useMemo<FeatureContext>(
    () => ({
      canEdit,
      accountType: toAccountType(accountTypeRaw),
      accountCount,
      platform: Platform.OS === 'android' ? 'android' : Platform.OS === 'ios' ? 'ios' : 'web',
      flags: { inboundMail, publicApi },
    }),
    [canEdit, accountTypeRaw, accountCount, inboundMail, publicApi]
  );
  const visible = useMemo(() => visibleFeatures(ctx), [ctx]);

  return { ctx, visible, isFreeTier, currentAccountId, visited };
}
