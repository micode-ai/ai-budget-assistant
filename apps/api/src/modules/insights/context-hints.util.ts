import type { SimilarCategoryPair } from '@budget/shared-types';

const MIN_SHARED_MERCHANTS = 3;
const MIN_COVERAGE = 0.6;

/** Lower case, diacritics stripped, emoji and punctuation removed, whitespace collapsed. */
export function normalizeCategoryName(name: string): string {
  return (name ?? '')
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

interface Cat {
  id: string;
  name: string;
  type: string;
}
interface Row {
  categoryId: string;
  merchant: string | null;
  /** Number of rows this entry stands for (grouped input); defaults to 1. */
  count?: number;
}

interface Candidate {
  pair: SimilarCategoryPair;
  rank: number; // higher = stronger
}

export function findSimilarCategoryPairs(categories: Cat[], rows: Row[]): SimilarCategoryPair[] {
  const rowCount = new Map<string, number>();
  const merchants = new Map<string, Map<string, { n: number; display: string }>>();
  for (const r of rows) {
    const w = r.count ?? 1;
    rowCount.set(r.categoryId, (rowCount.get(r.categoryId) ?? 0) + w);
    const display = r.merchant?.trim();
    if (!display) continue;
    const key = display.toLowerCase();
    let m = merchants.get(r.categoryId);
    if (!m) merchants.set(r.categoryId, (m = new Map()));
    const e = m.get(key);
    if (e) e.n += w;
    else m.set(key, { n: w, display });
  }
  const count = (id: string) => rowCount.get(id) ?? 0;

  const candidates: Candidate[] = [];
  for (let i = 0; i < categories.length; i++) {
    for (let j = i + 1; j < categories.length; j++) {
      const a = categories[i];
      const b = categories[j];
      if (a.type !== b.type) continue;
      // smaller -> larger; tie broken by id so the result is deterministic
      const [small, large] = count(a.id) < count(b.id) || (count(a.id) === count(b.id) && a.id < b.id) ? [a, b] : [b, a];

      const na = normalizeCategoryName(a.name);
      if (na && na === normalizeCategoryName(b.name)) {
        candidates.push({
          pair: { sourceId: small.id, targetId: large.id, reason: 'sameName', sharedMerchants: [] },
          rank: Number.MAX_SAFE_INTEGER,
        });
        continue;
      }

      const ms = merchants.get(small.id);
      const ml = merchants.get(large.id);
      if (!ms || !ml) continue;
      const shared = [...ms.entries()].filter(([k]) => ml.has(k));
      if (shared.length < MIN_SHARED_MERCHANTS) continue;
      const smallRows = count(small.id);
      const coveredRows = shared.reduce((s, [, v]) => s + v.n, 0);
      if (smallRows === 0 || coveredRows / smallRows < MIN_COVERAGE) continue;
      const top = shared
        .map(([k, v]) => ({ display: v.display, n: v.n + (ml.get(k)?.n ?? 0) }))
        .sort((x, y) => y.n - x.n || x.display.localeCompare(y.display))
        .slice(0, 2)
        .map((x) => x.display);
      candidates.push({
        pair: { sourceId: small.id, targetId: large.id, reason: 'sharedMerchants', sharedMerchants: top },
        rank: shared.length,
      });
    }
  }

  candidates.sort((x, y) => y.rank - x.rank);
  const used = new Set<string>();
  const out: SimilarCategoryPair[] = [];
  for (const c of candidates) {
    if (used.has(c.pair.sourceId) || used.has(c.pair.targetId)) continue;
    used.add(c.pair.sourceId);
    used.add(c.pair.targetId);
    out.push(c.pair);
  }
  return out;
}

/**
 * Normalise the `exclude` query param. Express turns `?exclude=a&exclude=b` into an
 * array, so accept a string or a string array, split each on commas, trim and drop
 * empties. Anything else reads as no exclusions.
 */
export function parseExcludeParam(raw: unknown): string[] {
  const parts = Array.isArray(raw) ? raw : [raw];
  return parts
    .filter((p): p is string => typeof p === 'string')
    .flatMap((p) => p.split(','))
    .map((s) => s.trim())
    .filter(Boolean);
}
