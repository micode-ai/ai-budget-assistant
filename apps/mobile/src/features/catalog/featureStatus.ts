import { FEATURE_REGISTRY, type FeatureEntry } from './featureRegistry';

/** A feature counts as "New" for this many days after its `since` date. */
export const NEW_BADGE_DAYS = 60;

/**
 * expo-router reports `getCurrentRoute().name` WITHOUT route groups (`budgets`, not
 * `(tabs)/budgets`; the home tab is `index`) and with `/index` on directory routes. Registry
 * routes carry the groups, so both sides are normalised the same way before comparing.
 */
function normalizeRoute(route: string): string {
  const segments = route.split('/').filter((s) => s !== '' && !/^\(.*\)$/.test(s));
  if (segments.length > 1 && segments[segments.length - 1] === 'index') segments.pop();
  return segments.length === 0 ? 'index' : segments.join('/');
}

/** The route's params as expo-router reports them (`getCurrentRoute()?.params`). */
export type RouteParams = Readonly<Record<string, unknown>> | undefined;

const DYNAMIC_SEGMENT = /^\[([^\].]+)\]$/;

/**
 * Does a registry route/visitRoute match the live route name? Equal segment by segment, except
 * that a dynamic live segment (`[id]`) also matches a CONCRETE registry segment when the route's
 * param of that name has exactly that value: `/help/32-safe-to-spend` matches the live route
 * `help/[id]` only with `params.id === '32-safe-to-spend'`. A registry segment that is itself
 * dynamic (`installments/[id]`) only matches the same dynamic name, so a bare `help/[id]` entry
 * would mark every help article — none exists, and none should be added.
 */
function routeMatches(pattern: string, name: string, params: RouteParams): boolean {
  if (pattern === name) return true;
  const want = pattern.split('/');
  const live = name.split('/');
  if (want.length !== live.length) return false;
  return live.every((seg, i) => {
    if (seg === want[i]) return true;
    const dyn = DYNAMIC_SEGMENT.exec(seg);
    if (!dyn || DYNAMIC_SEGMENT.test(want[i])) return false;
    const value = params?.[dyn[1]];
    return typeof value === 'string' && value === want[i];
  });
}

/**
 * Ids of every feature matching the current route name (and its params, for dynamic routes such
 * as `help/[id]`). When an entry has `visitRoutes` they REPLACE its `route` for matching (an entry
 * whose `route` is shared with another feature, like instalments on `/debts`, must not be marked
 * by visiting that other screen); such an entry lists its own route name in `visitRoutes` when
 * that should count.
 */
export function featuresForRouteName(
  routeName: string,
  params?: RouteParams,
  registry: readonly FeatureEntry[] = FEATURE_REGISTRY,
): string[] {
  const name = normalizeRoute(routeName);
  return registry
    .filter((e) => (e.visitRoutes ?? [e.route]).some((r) => routeMatches(normalizeRoute(r), name, params)))
    .map((e) => e.id);
}

/** Booleans only — nothing here is a count or a number derived from behaviour. */
export interface FeatureStatus {
  used: boolean;
  isNew: boolean;
  isPro: boolean;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function parseLocalDate(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

export function resolveFeatureStatus(
  entry: FeatureEntry,
  a: { visited: boolean; probeHit: boolean; isFreeTier: boolean; today: Date },
): FeatureStatus {
  let isNew = false;
  if (entry.since) {
    const since = parseLocalDate(entry.since);
    if (since) {
      const todayStart = new Date(a.today.getFullYear(), a.today.getMonth(), a.today.getDate());
      const days = Math.round((todayStart.getTime() - since.getTime()) / DAY_MS);
      isNew = days <= NEW_BADGE_DAYS;
    }
  }
  return {
    used: a.visited || a.probeHit,
    isNew,
    isPro: entry.tier === 'pro' && a.isFreeTier,
  };
}
