import {
  captureView,
  isEmptyView,
  viewMatches,
  type SavedView,
  type SavedViewSnapshot,
  type ScreenFilterState,
} from '../expenses/savedViews';
import { parsePaymentFilter } from '../expenses/paymentFilter';
import { SAVED_VIEW_FREE_LIMIT } from '../../stores/savedViewStore';
import type { HintCandidate } from './hintTypes';

/**
 * H14 — "the same filter applied again → keep it as a saved view". Decided on the device from the
 * transactions screen's own filter state and a per-account memory of the last filter applied on a
 * previous visit (`useSavedFilterHint`). Suggest-only: the action opens `SavedViewsBar`'s existing
 * inline save field, and the user names and saves the view.
 *
 * Pure: no React, no MMKV.
 */

/**
 * The subject: canonical JSON of the snapshot — sorted category ids and merchants, trimmed
 * lower-case query — so the same filter is one subject however it was picked.
 */
export function savedFilterSubject(state: ScreenFilterState): string {
  return snapshotSubject(captureView(state));
}

/** The same canonical subject, from a snapshot already captured. */
export function snapshotSubject(s: SavedViewSnapshot): string {
  return JSON.stringify({
    kind: s.kind,
    period: s.period,
    query: s.query.trim().toLowerCase(),
    categoryIds: [...s.categoryIds].sort(),
    merchants: [...s.merchants].sort(),
    // Absent when unset, so a filter remembered before this field existed still matches.
    ...(s.payment ? { payment: s.payment } : {}),
  });
}

/**
 * A filter worth saving narrows the list by what the user picked: a search, a category or a
 * merchant. The kind and period alone are the screen's own navigation (the phone's kind is always
 * its tab), so a tab or a period chip never makes a "filter applied again".
 */
export function isSaveableFilter(s: SavedViewSnapshot): boolean {
  return !isEmptyView(s) && (s.query !== '' || s.categoryIds.length > 0 || s.merchants.length > 0 || !!s.payment);
}

export function savedFilterHint(i: {
  current: ScreenFilterState;
  previousVisit: SavedViewSnapshot | null;
  changedThisVisit: boolean;
  views: SavedView[];
  isPro: boolean;
}): HintCandidate | null {
  const snapshot = captureView(i.current);
  if (!isSaveableFilter(snapshot)) return null;
  // A filter the screen merely kept from the previous visit is not "applied again" (Review Focus 4).
  if (!i.changedThisVisit || i.previousVisit === null) return null;
  if (!viewMatches({ ...i.previousVisit, id: '', name: '', createdAt: '' }, i.current)) return null;
  if (i.views.some((v) => viewMatches(v, i.current))) return null;
  // Saving would fail at the free limit — say nothing rather than lead to an upsell.
  if (!i.isPro && i.views.length >= SAVED_VIEW_FREE_LIMIT) return null;
  return { id: 'saveFilterView', slot: 'savedViews', subject: savedFilterSubject(i.current), write: true };
}

/** One visit's memory: what the previous visit left, and whether this visit changed the filter. */
export interface FilterMemory {
  /** `lastFilter:{userId}:{accountId}` scope the memory was read for. */
  scope: string | null;
  previousVisit: SavedViewSnapshot | null;
  changedThisVisit: boolean;
  /** The canonical snapshot last seen this visit (the one the visit started with, then each change). */
  baseline: string;
}

/** A re-render with the same snapshot keeps the memory (same object); any other snapshot is a change. */
export function nextFilterMemory(m: FilterMemory, snapshotKey: string): FilterMemory {
  if (snapshotKey === m.baseline) return m;
  return { ...m, changedThisVisit: true, baseline: snapshotKey };
}

/** The persisted memory's key in the `context-hints` MMKV instance (cleared on sign-out). */
export function lastFilterKey(userId: string | null | undefined, accountId: string | null | undefined): string | null {
  return userId && accountId ? `lastFilter:${userId}:${accountId}` : null;
}

/** Reads a stored snapshot; anything unreadable is "no previous visit". */
export function parseLastFilter(raw: string | undefined): SavedViewSnapshot | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<SavedViewSnapshot> | null;
    if (!v || typeof v !== 'object') return null;
    const strings = (x: unknown) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string') : []);
    const period = v.period === 'week' || v.period === 'month' || v.period === 'year' || v.period === 'all' ? v.period : null;
    return {
      kind: v.kind === 'expenses' || v.kind === 'income' ? v.kind : 'all',
      period,
      query: typeof v.query === 'string' ? v.query : '',
      categoryIds: strings(v.categoryIds),
      merchants: strings(v.merchants),
      payment: parsePaymentFilter(v.payment),
    };
  } catch {
    return null;
  }
}
