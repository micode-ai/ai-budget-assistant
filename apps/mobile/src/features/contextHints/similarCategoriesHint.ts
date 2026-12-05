import type { Category, ContextHintsResponse, SimilarCategoryPair } from '@budget/shared-types';
import type { HintCandidate, HintSlot } from './hintTypes';

/**
 * H4 — "similar categories → merge". The server finds the pairs (`GET /insights/hints`); the device
 * decides what to show from them. Pure: no React, no stores, no i18n instance.
 */

/** A server pair whose two categories are both live in the store, resolved to the local rows. */
export interface LiveSimilarPair {
  pair: SimilarCategoryPair;
  /** The category a merge would fold away. */
  source: Category;
  /** The category it would merge into. */
  target: Category;
  /** `sorted(sourceId, targetId).join('|')` — the dismissal subject. */
  subject: string;
}

/** The dismissal subject of a pair: order-independent, so A→B and B→A are one hint. */
export function similarPairSubject(a: string, b: string): string {
  return [a, b].sort().join('|');
}

/** The pairs answered for THIS account; a response for another account never decides. */
export function similarPairsFor(
  data: ContextHintsResponse | null,
  accountId: string | null,
): SimilarCategoryPair[] {
  if (!data || !accountId || data.accountId !== accountId) return [];
  return data.similarCategories ?? [];
}

/**
 * The live local category a server id names: its own id, or a device-created row that still
 * carries the server's id as its clientId (category-id-resolution.md). Deleted rows never resolve.
 */
function resolveLive(id: string, live: readonly Category[]): Category | null {
  return live.find((c) => !c.isDeleted && (c.id === id || c.clientId === id)) ?? null;
}

/**
 * Pairs whose two categories are both still live and still of one type. A category deleted or
 * merged after the response was answered drops its pair, so the hint never opens the merge sheet
 * on a dead category (Review Focus 2).
 */
export function liveSimilarPairs(
  pairs: readonly SimilarCategoryPair[],
  live: readonly Category[],
): LiveSimilarPair[] {
  const out: LiveSimilarPair[] = [];
  const seen = new Set<string>();
  for (const pair of pairs) {
    const source = resolveLive(pair.sourceId, live);
    const target = resolveLive(pair.targetId, live);
    if (!source || !target || source.id === target.id || source.type !== target.type) continue;
    const subject = similarPairSubject(pair.sourceId, pair.targetId);
    if (seen.has(subject)) continue;
    seen.add(subject);
    out.push({ pair, source, target, subject });
  }
  return out;
}

function toCandidate(p: LiveSimilarPair, slot: HintSlot): HintCandidate {
  return { id: 'similarCategories', slot, subject: p.subject, write: true };
}

/** H4 candidates in server order (the priority). A write hint: hidden for viewers / archived trips. */
export function similarCategoriesHints(
  pairs: readonly SimilarCategoryPair[],
  live: readonly Category[],
  slot: HintSlot = 'categoriesList',
): HintCandidate[] {
  return liveSimilarPairs(pairs, live).map((p) => toCandidate(p, slot));
}

/** A row id on screen matches a category by its local id or its clientId. */
function rowIndex(c: Category, rowIds: readonly (string | null | undefined)[]): number {
  return rowIds.findIndex((id) => !!id && (id === c.id || (!!c.clientId && id === c.clientId)));
}

/**
 * Where the caption goes in a breakdown list: the id of the LATER of the pair's two rows, so it
 * sits under the pair. `null` when either category is not on screen — then no hint.
 */
export function similarPairAnchor(
  p: LiveSimilarPair,
  rowIds: readonly (string | null | undefined)[],
): string | null {
  const a = rowIndex(p.source, rowIds);
  const b = rowIndex(p.target, rowIds);
  if (a < 0 || b < 0) return null;
  return rowIds[Math.max(a, b)] ?? null;
}

type Translate = (key: string, opts?: Record<string, unknown>) => string;

/**
 * The sentence. Names the two categories and at most two shared merchants — the user's own data,
 * never a count. Without merchants (a same-name pair) it uses the same-name sentence.
 */
export function similarCategoriesHintText(
  p: LiveSimilarPair,
  t: Translate,
  label: (c: Category) => string,
): string {
  const a = label(p.source);
  const b = label(p.target);
  const merchants = p.pair.sharedMerchants.filter((m) => !!m && m.trim().length > 0).slice(0, 2);
  if (p.pair.reason !== 'sharedMerchants' || merchants.length === 0) {
    return t('contextHints.sameName', { a, b });
  }
  const list =
    merchants.length === 2
      ? t('contextHints.merchantPair', { first: merchants[0], second: merchants[1] })
      : merchants[0];
  return t('contextHints.similarCategories', { a, b, merchants: list });
}

export interface CompleteSimilarMergeDeps {
  dismiss: (id: 'similarCategories', subject: string) => void;
  invalidate: () => void;
}

/** After the merge sheet's success path: the hint is done, and the pairs are asked for again. */
export function completeSimilarCategoriesMerge(subject: string, deps: CompleteSimilarMergeDeps): void {
  deps.dismiss('similarCategories', subject);
  deps.invalidate();
}
