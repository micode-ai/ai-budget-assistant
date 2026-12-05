/**
 * Pure: turns the "For you" rules into the candidates `resolveForYou` picks from. Every decision
 * is the catalog's own — visibility through `isFeatureVisible`, "used" and "Pro" through
 * `resolveFeatureStatus` — so the slot can never suggest something the catalog would hide, or
 * call "not tried" something the catalog calls used.
 */
import { holds, isFeatureVisible, type FeatureContext } from '../catalog/featureConditions';
import { FEATURE_REGISTRY, type UsageProbe } from '../catalog/featureRegistry';
import { resolveFeatureStatus } from '../catalog/featureStatus';
import { isInMonthEndWindow, type ForYouRule, type ForYouTrigger } from './forYouRules';
import type { ForYouCandidate } from './selectForYou';

export interface BuildForYouCandidatesInput {
  rules: readonly ForYouRule[];
  ctx: FeatureContext;
  isFreeTier: boolean;
  /** `featureVisitStore.visited` — only the presence of an id is read. */
  visited: Record<string, string>;
  probes: Partial<Record<UsageProbe, boolean>>;
  now: Date;
  /** The current account's financial-month anchor (`readAnchorDay`). */
  anchorDay: number | null;
  /**
   * Features another surface on the same render already offers (a context hint, e.g. H2 for
   * `all-accounts`): their rules are unavailable, so the home never offers one feature twice.
   */
  suppressedFeatureIds?: readonly string[];
}

function triggerHolds(trigger: ForYouTrigger, a: BuildForYouCandidatesInput): boolean {
  if ('probe' in trigger) return a.probes[trigger.probe] === true;
  if ('condition' in trigger) return holds(trigger.condition, a.ctx);
  return isInMonthEndWindow(a.now, a.anchorDay);
}

export function buildForYouCandidates(a: BuildForYouCandidatesInput): ForYouCandidate[] {
  return a.rules.map((rule) => {
    const triggered = triggerHolds(rule.trigger, a);
    const entry = FEATURE_REGISTRY.find((e) => e.id === rule.featureId);
    if (!entry) return { ruleId: rule.id, triggered, available: false, used: false };
    const status = resolveFeatureStatus(entry, {
      visited: entry.id in a.visited,
      probeHit: entry.usedWhen ? a.probes[entry.usedWhen] === true : false,
      isFreeTier: a.isFreeTier,
      today: a.now,
    });
    return {
      ruleId: rule.id,
      triggered,
      // Pro is never suggested to a free user: the slot must not lead to the paywall.
      available:
        isFeatureVisible(entry, a.ctx) && !status.isPro && !(a.suppressedFeatureIds ?? []).includes(entry.id),
      used: status.used,
    };
  });
}

/**
 * Every probe the rules need: the trigger probes plus the suggested features' `usedWhen` probes.
 * Static for a given rule list, so the caller can compute it once at module scope.
 */
export function forYouProbes(rules: readonly ForYouRule[]): UsageProbe[] {
  const out = new Set<UsageProbe>();
  for (const rule of rules) {
    if ('probe' in rule.trigger) out.add(rule.trigger.probe);
    const usedWhen = FEATURE_REGISTRY.find((e) => e.id === rule.featureId)?.usedWhen;
    if (usedWhen) out.add(usedWhen);
  }
  return [...out];
}
