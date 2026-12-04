import type { UsageProbe } from './featureRegistry';
import { useAccountStore } from '../../stores/accountStore';
import { useInstallmentStore } from '../../stores/installmentStore';
import { useUserSubscriptionStore, readCachedSubscriptions } from '../../stores/userSubscriptionStore';
import { useShoppingListStore } from '../../stores/shoppingListStore';
import { useGroupStore } from '../../stores/groupStore';
import { hasShoppingListItems } from '../../db/shoppingListItemRepository';

/**
 * "You use this" seeding for the probes whose stores fill only when their own screen mounts
 * (instalments, tracked subscriptions, shopping list, shared groups). Without it, an established
 * user opening the catalog first saw "Not tried yet" for things they use every week.
 *
 * Each seed prefers a LOCAL answer and only falls back to the store's existing load:
 * - shopping list: native reads SQLite (`hasShoppingListItems`); web, which has no SQLite, runs the
 *   store's `hydrate()` when it holds no list yet.
 * - tracked subscriptions: the per-account MMKV cache the store already writes; the store's
 *   `loadSubscriptions()` only when that cache is empty too.
 * - instalments and groups: no local copy exists, so the store's own load (one request each).
 * Nothing runs without a current account, and a seed is not retried for the same account within
 * `SEED_RETRY_MS`, so reopening the palette does not repeat requests. The answers are yes/no only.
 */
export type SeededProbe = Extract<UsageProbe, 'installments' | 'trackedSubscriptions' | 'shoppingItems' | 'groups'>;

export const SEEDED_PROBES: readonly SeededProbe[] = ['installments', 'trackedSubscriptions', 'shoppingItems', 'groups'];

export const SEED_RETRY_MS = 5 * 60 * 1000;

export interface SeedSnapshot {
  /** The account `installmentStore` last loaded for (null = never). */
  installmentsLoadedFor: string | null;
  subscriptionCount: number;
  shoppingListCount: number;
  shoppingHasItems: boolean;
  groupCount: number;
}

export interface PlanUsageSeedsInput {
  accountId: string | null;
  probes: readonly UsageProbe[];
  platform: 'native' | 'web';
  snapshot: SeedSnapshot;
  /** `${accountId}:${probe}` → when that seed last ran (ms). */
  lastRun: ReadonlyMap<string, number>;
  now: number;
}

export const seedKey = (accountId: string, probe: SeededProbe) => `${accountId}:${probe}`;

/**
 * When each seed last ran, for `SEED_RETRY_MS`. Time-bounded rather than "once per session", so it
 * needs no clearing on sign-out: at worst a re-signed-in user waits out the window or opens the
 * screen itself.
 */
const lastSeedRun = new Map<string, number>();

/** Test hook. */
export function resetUsageSeedTimes(): void {
  lastSeedRun.clear();
}

/** Plans the seeds due now and stamps them as run. */
export function takeDueUsageSeeds(
  accountId: string | null,
  probes: readonly UsageProbe[],
  platform: 'native' | 'web',
  now: number = Date.now(),
): SeededProbe[] {
  const due = planUsageSeeds({ accountId, probes, platform, snapshot: readSeedSnapshot(), lastRun: lastSeedRun, now });
  for (const p of due) lastSeedRun.set(seedKey(accountId as string, p), now);
  return due;
}

/** Which seeds to run now. Pure. */
export function planUsageSeeds(a: PlanUsageSeedsInput): SeededProbe[] {
  const { accountId, snapshot: s } = a;
  if (!accountId) return [];
  const wanted = new Set(a.probes);
  return SEEDED_PROBES.filter((p) => {
    if (!wanted.has(p)) return false;
    const last = a.lastRun.get(seedKey(accountId, p));
    if (last !== undefined && a.now - last < SEED_RETRY_MS) return false;
    switch (p) {
      case 'installments':
        return s.installmentsLoadedFor !== accountId;
      case 'trackedSubscriptions':
        return s.subscriptionCount === 0;
      case 'shoppingItems':
        // Native asks SQLite whenever the store shows no item; web can only load, and a store that
        // already holds lists has been hydrated.
        return a.platform === 'native' ? !s.shoppingHasItems : s.shoppingListCount === 0;
      case 'groups':
        return s.groupCount === 0;
    }
  });
}

/** Store probes OR'd with seeded local answers: a seed can only add a "yes". Pure. */
export function mergeProbeAnswers(
  store: Partial<Record<UsageProbe, boolean>>,
  seeded: Partial<Record<UsageProbe, boolean>>,
): Partial<Record<UsageProbe, boolean>> {
  const out = { ...store };
  for (const [k, v] of Object.entries(seeded) as [UsageProbe, boolean][]) out[k] = out[k] === true || v;
  return out;
}

export function readSeedSnapshot(): SeedSnapshot {
  const shopping = useShoppingListStore.getState();
  return {
    installmentsLoadedFor: useInstallmentStore.getState().loadedAccountId,
    subscriptionCount: useUserSubscriptionStore.getState().subscriptions.length,
    shoppingListCount: shopping.lists.length,
    shoppingHasItems: shopping.items.length > 0 || shopping.lists.some((l) => (l.items?.length ?? 0) > 0),
    groupCount: useGroupStore.getState().groups.length,
  };
}

/**
 * Runs one seed. Resolves to a local yes/no answer when the seed read one (SQLite, MMKV cache),
 * or `null` when it triggered a store load instead — the catalog's store subscriptions then pick
 * the data up. Never rejects.
 */
export async function runUsageSeed(
  probe: SeededProbe,
  accountId: string,
  platform: 'native' | 'web',
): Promise<boolean | null> {
  // The account switched before this ran: the answer would belong to another account.
  const stillCurrent = () => useAccountStore.getState().currentAccountId === accountId;
  try {
    switch (probe) {
      case 'installments':
        await useInstallmentStore.getState().loadPlans();
        return null;
      case 'trackedSubscriptions':
        if (readCachedSubscriptions(accountId).length > 0) return true;
        await useUserSubscriptionStore.getState().loadSubscriptions();
        return null;
      case 'shoppingItems':
        if (platform === 'native') {
          const has = await hasShoppingListItems(accountId);
          return stillCurrent() ? has : null;
        }
        await useShoppingListStore.getState().hydrate();
        return null;
      case 'groups':
        await useGroupStore.getState().loadGroups();
        return null;
    }
  } catch (e) {
    // Offline or a server error: the tile simply stays "Not tried yet". Expected, so warn only.
    console.warn(`[featureCatalog] usage seed ${probe} skipped:`, e instanceof Error ? e.message : e);
    return null;
  }
}
