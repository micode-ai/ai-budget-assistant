import { create } from 'zustand';
import { SEEDED_PROBES, type SeededProbe, type UsageProbe } from './featureRegistry';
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
export { SEEDED_PROBES, type SeededProbe } from './featureRegistry';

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
 * When each seed last ran, for `SEED_RETRY_MS` (time-bounded rather than "once per session").
 * Cleared on sign-out through `useUsageSeedStore.reset()` (`resetUsageSeedTimes`), so a user who
 * signs back in is seeded again at once.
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

/**
 * The seeds' outcomes, shared by every consumer (the catalog screen and the home "For you" card).
 * The run throttle above is module-level, so a seed answered for one consumer is not re-run for the
 * next within `SEED_RETRY_MS`; the answer therefore has to live here too, or the second consumer
 * would see "Not tried yet" for data the first one found. Keyed by `seedKey(accountId, probe)`.
 * - `answers`: a local yes/no a seed read (SQLite, MMKV cache). A store-load seed leaves none: the
 *   store itself then answers through the store probes.
 * - `done`: the seed has finished (or was not needed because the store already held the data), so
 *   the probe's answer can be trusted. Never unset while signed in: a re-run after the throttle
 *   window does not make an answered probe "unknown" again.
 * - `running`: a seed is in flight.
 */
interface UsageSeedState {
  answers: Record<string, boolean>;
  done: Record<string, true>;
  running: Record<string, true>;
  /** Sign-out: clears the outcomes and the run throttle. */
  reset: () => void;
}

const EMPTY_SEED_STATE = { answers: {}, done: {}, running: {} };

export const useUsageSeedStore = create<UsageSeedState>((set) => ({
  ...EMPTY_SEED_STATE,
  reset: () => {
    resetUsageSeedTimes();
    set(EMPTY_SEED_STATE);
  },
}));

/**
 * Runs the seeds due for this account and records every outcome in `useUsageSeedStore`. A wanted
 * seed that is not due and not in flight is marked done at once (the store holds the data, or an
 * earlier run already finished). Resolves when the started seeds have finished; never rejects.
 */
export async function startUsageSeeds(
  accountId: string | null,
  probes: readonly UsageProbe[],
  platform: 'native' | 'web',
  now: number = Date.now(),
): Promise<void> {
  if (!accountId) return;
  const due = takeDueUsageSeeds(accountId, probes, platform, now);
  const wanted = SEEDED_PROBES.filter((p) => probes.includes(p));
  const st = useUsageSeedStore;
  const running = st.getState().running;
  const doneNow = wanted.filter((p) => !due.includes(p) && !running[seedKey(accountId, p)]);
  if (doneNow.length > 0 || due.length > 0) {
    st.setState((s) => {
      const done = { ...s.done };
      for (const p of doneNow) done[seedKey(accountId, p)] = true;
      const run = { ...s.running };
      for (const p of due) run[seedKey(accountId, p)] = true;
      return { done, running: run };
    });
  }
  await Promise.all(
    due.map(async (p) => {
      const answer = await runUsageSeed(p, accountId, platform);
      const key = seedKey(accountId, p);
      st.setState((s) => {
        const run = { ...s.running };
        delete run[key];
        return {
          running: run,
          done: { ...s.done, [key]: true },
          answers: answer === null ? s.answers : { ...s.answers, [key]: answer },
        };
      });
    }),
  );
}

/** This account's seeded answers for the given probes. Pure. */
export function pickSeedAnswers(
  answers: Record<string, boolean>,
  accountId: string | null,
  probes: readonly UsageProbe[],
): Partial<Record<UsageProbe, boolean>> {
  const out: Partial<Record<UsageProbe, boolean>> = {};
  if (!accountId) return out;
  for (const p of SEEDED_PROBES) {
    if (!probes.includes(p)) continue;
    const v = answers[seedKey(accountId, p)];
    if (v !== undefined) out[p] = v;
  }
  return out;
}

/** For each wanted seeded probe: has its seed finished for this account. Pure. */
export function pickSeedsSettled(
  done: Record<string, true>,
  accountId: string | null,
  probes: readonly UsageProbe[],
): Partial<Record<UsageProbe, boolean>> {
  const out: Partial<Record<UsageProbe, boolean>> = {};
  for (const p of SEEDED_PROBES) {
    if (!probes.includes(p)) continue;
    out[p] = !!accountId && done[seedKey(accountId, p)] === true;
  }
  return out;
}
