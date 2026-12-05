import { useCallback, useEffect, useMemo } from 'react';
import { useFeatureContext, useFeatureUsageState } from '../catalog/useFeatureContext';
import { FEATURE_REGISTRY, featureHref, type FeatureEntry, type UsageProbe } from '../catalog/featureRegistry';
import { readAnchorDay } from '../../hooks/useFinancialMonth';
import { useForYouStore } from '../../stores/forYouStore';
import { useWhatsNewStore } from '../../stores/whatsNewStore';
import { useHydrationStore } from '../../stores/hydrateTransactions';
import { useDebtStore } from '../../stores/debtStore';
import { useInstallmentStore } from '../../stores/installmentStore';
import { buildForYouCandidates, forYouProbes } from './buildForYouCandidates';
import { decideForYou, forYouActive, forYouSettled, markUnopenable } from './forYouGate';
import { FOR_YOU_RULES, type ForYouRule } from './forYouRules';
import { snoozeForYou } from './selectForYou';

const PROBES: readonly UsageProbe[] = forYouProbes(FOR_YOU_RULES);
const NO_PROBES: readonly UsageProbe[] = [];

function localDay(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function entryFor(ruleId: string): { rule: ForYouRule; entry: FeatureEntry } | null {
  const rule = FOR_YOU_RULES.find((r) => r.id === ruleId);
  const entry = rule && FEATURE_REGISTRY.find((e) => e.id === rule.featureId);
  return rule && entry ? { rule, entry } : null;
}

export interface ForYouSuggestion {
  rule: ForYouRule;
  entry: FeatureEntry;
  href: string;
  notNow: () => void;
}

/**
 * The one "For you" suggestion for the home screen, or `null`. Called ONCE per dashboard
 * (`DashboardMobile` / `DashboardDesktop`, only one of which is mounted) and handed to the widget
 * through `HomeWidgetContext`, so there is a single writer and the layout knows before rendering
 * whether the card has anything to show.
 *
 * Idle — no probe, no seed, no flag request, no store subscription beyond its own gates, no pick,
 * no write — while the widget is hidden (`enabled`), the dashboard's data is not ready (`ready`),
 * the What's New spotlight was shown this session, or the first-week card is visible / ended today
 * (`firstWeekAllows`). While active but not yet settled (see
 * `forYouSettled`) it neither picks nor writes. The resolved state is persisted from an effect,
 * never during render. The decisions themselves are the pure `forYouGate.ts`.
 */
export function useForYouSuggestion({
  enabled,
  ready,
  firstWeekAllows = true,
  suppressedFeatureIds,
}: {
  enabled: boolean;
  ready: boolean;
  /** `forYouAllowedByFirstWeek(...)` — false while the first-week card is visible or ended today. */
  firstWeekAllows?: boolean;
  /** Features a context hint on the same dashboard already offers (H2 → `all-accounts`). */
  suppressedFeatureIds?: readonly string[];
}): ForYouSuggestion | null {
  const whatsNewShown = useWhatsNewStore((s) => s.shownThisSession);
  const active = forYouActive({ enabled, ready, whatsNewShown, firstWeekAllows });

  // No rule targets a flag-gated feature, so no flag request. Flip to `probeFlags: active` if a rule
  // ever targets a flagged feature.
  const { ctx, isFreeTier, currentAccountId, visited } = useFeatureContext({ probeFlags: false });
  const { answers: probes, seedsSettled } = useFeatureUsageState(
    active ? PROBES : NO_PROBES,
    active ? currentAccountId : null,
  );
  const transactionsHydratedFor = useHydrationStore((s) => (active ? s.hydratedAccountId : null));
  const debtsLoadedFor = useDebtStore((s) => (active ? s.loadedAccountId : null));
  const installmentsReadyFor = useInstallmentStore((s) =>
    active && s.status === 'ready' ? s.loadedAccountId : null,
  );
  const stored = useForYouStore((s) => s.state);
  const setState = useForYouStore((s) => s.setState);
  const today = localDay(new Date());
  // A string key, so a fresh array literal per render does not defeat the memo below.
  const suppressedKey = (suppressedFeatureIds ?? []).join('|');

  const settled =
    active &&
    forYouSettled(PROBES, {
      accountId: currentAccountId,
      transactionsHydratedFor,
      debtsLoadedFor,
      seedsSettled,
      installmentsReadyFor,
    });

  const candidates = useMemo(() => {
    if (!active) return null;
    const built = buildForYouCandidates({
      rules: FOR_YOU_RULES,
      ctx,
      isFreeTier,
      visited,
      probes,
      now: new Date(),
      anchorDay: readAnchorDay(),
      suppressedFeatureIds: suppressedKey ? suppressedKey.split('|') : [],
    });
    return markUnopenable(built, (ruleId) => {
      const found = entryFor(ruleId);
      return !!found && featureHref(found.entry, currentAccountId) !== null;
    });
    // `today` stands for `now` (a fresh Date per render would defeat the memo);
    // `currentAccountId` also re-reads the anchor day.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, ctx, isFreeTier, visited, probes, today, currentAccountId, suppressedKey]);

  const decision = useMemo(
    () => decideForYou({ active, settled, candidates, stored, today }),
    [active, settled, candidates, stored, today],
  );

  useEffect(() => {
    if (decision.next) setState(decision.next);
  }, [decision, setState]);

  const showRuleId = decision.showRuleId;
  const notNow = useCallback(() => {
    if (!showRuleId) return;
    setState(snoozeForYou(useForYouStore.getState().state, showRuleId, localDay(new Date())));
  }, [showRuleId, setState]);

  return useMemo(() => {
    if (!showRuleId) return null;
    const found = entryFor(showRuleId);
    const href = found ? featureHref(found.entry, currentAccountId) : null;
    if (!found || !href) return null;
    return { rule: found.rule, entry: found.entry, href, notNow };
  }, [showRuleId, currentAccountId, notNow]);
}
