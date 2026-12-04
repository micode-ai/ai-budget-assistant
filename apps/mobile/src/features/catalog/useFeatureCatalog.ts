import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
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
import { useHelpContent } from '@/help/useHelpContent';
import { visiblePhoneHubRows } from '@/features/settings/settingsHubRows';
import { visibleFeatures, type FeatureContext } from './featureConditions';
import type { UsageProbe } from './featureRegistry';
import { runUsageProbes } from './featureUsageProbes';
import { mergeProbeAnswers, runUsageSeed, takeDueUsageSeeds } from './featureUsageSeeding';
import { searchCatalog, type SettingsSearchItem } from './catalogSearch';
import {
  buildCatalogSections,
  buildFeatureSearchItems,
  buildSettingsSearchItems,
  type CatalogTile,
} from './catalogModel';

const ACCOUNT_TYPES: readonly AccountType[] = ['personal', 'business', 'shared', 'investment', 'trip'];

function toAccountType(type: string | undefined): FeatureContext['accountType'] {
  return ACCOUNT_TYPES.includes(type as AccountType) ? (type as AccountType) : 'personal';
}

/**
 * Re-runs the usage probes whenever one of the stores they read changes. On web the stores fill
 * from the API after the screen mounts, so a probe run only on mount would report "not tried yet"
 * for data that arrives a second later. Only the array references are selected, so this costs a
 * re-render of the catalog screen per store update — and only while that screen is open, never on
 * a hot path elsewhere.
 */
function useProbeResults(probes: readonly UsageProbe[]): Partial<Record<UsageProbe, boolean>> {
  const expenses = useExpenseStore((s) => s.expenses);
  const incomes = useIncomeStore((s) => s.incomes);
  const budgets = useBudgetStore((s) => s.budgets);
  const goals = useGoalStore((s) => s.goals);
  const lentDebts = useDebtStore((s) => s.lentDebts);
  const borrowedDebts = useDebtStore((s) => s.borrowedDebts);
  const plans = useInstallmentStore((s) => s.plans);
  const trackedSubs = useUserSubscriptionStore((s) => s.subscriptions);
  const shoppingItems = useShoppingListStore((s) => s.items);
  const shoppingLists = useShoppingListStore((s) => s.lists);
  const walletBalances = useWalletStore((s) => s.walletBalances);
  const groups = useGroupStore((s) => s.groups);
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
 * Fire-and-forget: rendering never waits. A store load lands in `useProbeResults` through its
 * subscriptions; a local read (SQLite, MMKV cache) comes back here, kept per account so a late
 * answer for the previous account is never shown for the new one.
 */
function useUsageSeeds(
  probes: readonly UsageProbe[],
  accountId: string | null,
): Partial<Record<UsageProbe, boolean>> {
  const [local, setLocal] = useState<{ accountId: string | null; answers: Partial<Record<UsageProbe, boolean>> }>({
    accountId: null,
    answers: {},
  });
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const probeKey = probes.join(',');
  useEffect(() => {
    if (!accountId) return;
    const platform = Platform.OS === 'web' ? 'web' : 'native';
    for (const probe of takeDueUsageSeeds(accountId, probes, platform)) {
      void runUsageSeed(probe, accountId, platform).then((answer) => {
        if (!mounted.current || answer === null) return;
        setLocal((prev) => ({
          accountId,
          answers: { ...(prev.accountId === accountId ? prev.answers : {}), [probe]: answer },
        }));
      });
    }
    // `probeKey` stands for `probes`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId, probeKey]);

  return local.accountId === accountId ? local.answers : NO_ANSWERS;
}

const NO_ANSWERS: Partial<Record<UsageProbe, boolean>> = {};

export interface UseFeatureCatalogOptions {
  query: string;
  /**
   * Settings source for the search. Defaults to the phone settings hub rows; the desktop layout
   * passes its own (the settings registry), because desktop has no Reference-data hub.
   */
  settings?: SettingsSearchItem[];
}

/**
 * Everything the "All features" screen and the search draw: the visible tiles grouped with their
 * statuses, and the search results for `query`. Shared by the phone and desktop layouts.
 */
export function useFeatureCatalog({ query, settings }: UseFeatureCatalogOptions) {
  const { t, i18n } = useTranslation();

  // Feature-flag probes, as the settings hub runs them: a flagged tile stays hidden until its
  // probe answers "available" (offline = hidden).
  useEffect(() => {
    void useInboundReceiptStore.getState().probe();
    void useDeveloperAppsStore.getState().probe();
  }, []);
  const inboundMail = useInboundReceiptStore((s) => s.availability === 'available');
  const publicApi = useDeveloperAppsStore((s) => s.availability === 'available');

  const canEdit = useAccountStore((s) => s.canEdit());
  const currentAccountId = useAccountStore((s) => s.currentAccountId);
  const accountTypeRaw = useAccountStore((s) => s.currentAccount()?.type);
  const accountCount = useAccountStore((s) => s.accounts.length);
  const isFreeTier = useSubscriptionStore((s) => !s.isPaid());
  const visited = useFeatureVisitStore((s) => s.visited);

  const visible = useMemo(
    () =>
      visibleFeatures({
        canEdit,
        accountType: toAccountType(accountTypeRaw),
        accountCount,
        platform: Platform.OS === 'android' ? 'android' : Platform.OS === 'ios' ? 'ios' : 'web',
        flags: { inboundMail, publicApi },
      }),
    [canEdit, accountTypeRaw, accountCount, inboundMail, publicApi]
  );

  const neededProbes = useMemo(
    () => [...new Set(visible.map((e) => e.usedWhen).filter((p): p is UsageProbe => !!p))],
    [visible]
  );
  const storeProbes = useProbeResults(neededProbes);
  const seeded = useUsageSeeds(neededProbes, currentAccountId);
  const probes = useMemo(() => mergeProbeAnswers(storeProbes, seeded), [storeProbes, seeded]);

  // Computed once per mount: the "New" window moving at midnight while the screen is open is noise.
  const [today] = useState(() => new Date());

  const sections = useMemo(
    () => buildCatalogSections({ visible, visited, probes, isFreeTier, today, currentAccountId }),
    [visible, visited, probes, isFreeTier, today, currentAccountId]
  );

  // Search sources. Strings are re-read when the language changes.
  const featureItems = useMemo(
    () => buildFeatureSearchItems(visible, t, currentAccountId),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visible, currentAccountId, t, i18n.language]
  );
  const phoneSettings = useMemo(
    () => buildSettingsSearchItems(visiblePhoneHubRows({ inboundMail, publicApi }), t),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [inboundMail, publicApi, t, i18n.language]
  );
  const settingsItems = settings ?? phoneSettings;

  const { sections: helpSections } = useHelpContent(i18n.language);
  const helpArticles = useMemo(() => (helpSections ?? []).filter((s) => s.id !== '00-index'), [helpSections]);

  const results = useMemo(
    () => searchCatalog({ query, features: featureItems, settings: settingsItems, help: helpArticles }),
    [query, featureItems, settingsItems, helpArticles]
  );

  // Search hits as tiles (href + status), looked up from the sections so both views agree.
  const featureResults = useMemo(() => {
    const byId = new Map(sections.flatMap((sec) => sec.items).map((tile) => [tile.entry.id, tile]));
    return results.features.map((e) => byId.get(e.id)).filter((tile): tile is CatalogTile => !!tile);
  }, [sections, results.features]);

  return {
    sections,
    results,
    featureResults,
    isSearching: query.trim() !== '',
    hasResults: featureResults.length + results.settings.length + results.help.length > 0,
  };
}

export type UseFeatureCatalogReturn = ReturnType<typeof useFeatureCatalog>;
