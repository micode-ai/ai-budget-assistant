/**
 * Which categories the picker row shows (ABA-947). Pure so it is testable:
 * counts the category of the most recent transactions, ties broken by recency,
 * padded from the tree order when there is little history.
 */

export const FREQUENT_ROW_SIZE = 8;
const HISTORY_WINDOW = 200;

interface RowCategory {
  id: string;
  parentId?: string | null;
  isDeleted?: boolean;
}

interface RowTransaction {
  categoryId?: string | null;
  date?: Date | string | number | null;
}

function time(d: RowTransaction['date']): number {
  if (d == null) return 0;
  const n = d instanceof Date ? d.getTime() : new Date(d).getTime();
  return Number.isFinite(n) ? n : 0;
}

/**
 * @param categories  the live categories of one type, in tree order
 * @param transactions loaded expenses or incomes of the same type, any order
 * @param selectedId  always in the row when live: kept in its slot, else prepended
 */
export function pickFrequentCategoryIds(
  categories: readonly RowCategory[],
  transactions: readonly RowTransaction[],
  selectedId: string,
  limit: number = FREQUENT_ROW_SIZE,
): string[] {
  const live = categories.filter((c) => !c.isDeleted);
  const liveIds = new Set(live.map((c) => c.id));

  const recent = [...transactions]
    .sort((a, b) => time(b.date) - time(a.date))
    .slice(0, HISTORY_WINDOW);

  const stats = new Map<string, { count: number; latest: number }>();
  for (const tx of recent) {
    const id = tx.categoryId;
    if (!id || !liveIds.has(id)) continue;
    const s = stats.get(id);
    const ts = time(tx.date);
    if (s) {
      s.count += 1;
      if (ts > s.latest) s.latest = ts;
    } else {
      stats.set(id, { count: 1, latest: ts });
    }
  }

  const ranked = [...stats.entries()]
    .sort((a, b) => b[1].count - a[1].count || b[1].latest - a[1].latest)
    .map(([id]) => id);

  const out: string[] = [];
  for (const id of ranked) {
    if (out.length >= limit) break;
    if (!out.includes(id)) out.push(id);
  }
  if (out.length < limit) {
    // Little history: fill with top-level categories in tree order.
    for (const c of live) {
      if (out.length >= limit) break;
      if (c.parentId && liveIds.has(c.parentId)) continue;
      if (!out.includes(c.id)) out.push(c.id);
    }
  }
  return withSelectedCategory(out, liveIds, selectedId, limit);
}

/**
 * A selected chip already in the row keeps its slot, so tapping one never
 * reshuffles the row under the finger; one outside it is prepended. Ids no
 * longer live are dropped. Never moves a chip that is already in the row.
 */
export function withSelectedCategory(
  row: readonly string[],
  liveIds: ReadonlySet<string>,
  selectedId: string,
  limit: number = FREQUENT_ROW_SIZE,
): string[] {
  const out = row.filter((id) => liveIds.has(id));
  if (selectedId && liveIds.has(selectedId) && !out.includes(selectedId)) {
    out.unshift(selectedId);
    if (out.length > limit) out.pop();
  }
  return out;
}

/**
 * Repairs a frozen row whose ids stopped being live: keeps the survivors in
 * their order and APPENDS ids from a fresh ranking until the row is full.
 * Without it a row frozen on ids the store later replaced (a sync folding a
 * device-id twin into the server's row, a seed tombstoned on the first pull)
 * shrank to nothing and the form offered no category but "All…". Appending
 * never moves a chip already there (ABA-969).
 */
export function topUpRow(
  row: readonly string[],
  liveIds: ReadonlySet<string>,
  fresh: readonly string[],
  limit: number = FREQUENT_ROW_SIZE,
): string[] {
  const out = row.filter((id) => liveIds.has(id));
  for (const id of fresh) {
    if (out.length >= limit) break;
    if (liveIds.has(id) && !out.includes(id)) out.push(id);
  }
  return out;
}

/**
 * The phone's two rows: the ranking alternates between them, so the most used categories are at the
 * left of both. A chip's row comes from its place in the frozen ranking, so prepending a selected
 * category from outside it (to the second row, under "All…") never moves the others (ABA-969).
 */
export function splitPickerRows(ids: readonly string[], ranked: readonly string[]): [string[], string[]] {
  const top: string[] = [];
  const bottom: string[] = [];
  for (const id of ids) {
    const slot = ranked.indexOf(id);
    (slot >= 0 && slot % 2 === 0 ? top : bottom).push(id);
  }
  return [top, bottom];
}

/** Case- and diacritics-insensitive form used by the picker search. */
export function normalizeForSearch(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

interface TreeRow<T> {
  category: T;
  depth: 0 | 1;
}

/**
 * Filters a tree-ordered list by a query on the display name. A parent whose
 * child matches stays (so the child keeps its heading); a matching parent
 * brings none of its children unless they match too.
 */
export function filterCategoryTree<T extends { id: string }>(
  rows: readonly TreeRow<T>[],
  query: string,
  nameOf: (c: T) => string,
): TreeRow<T>[] {
  const q = normalizeForSearch(query);
  if (!q) return [...rows];
  const out: TreeRow<T>[] = [];
  let pendingParent: TreeRow<T> | null = null;
  let parentEmitted = false;
  for (const row of rows) {
    const hit = normalizeForSearch(nameOf(row.category)).includes(q);
    if (row.depth === 0) {
      pendingParent = row;
      parentEmitted = false;
      if (hit) {
        out.push(row);
        parentEmitted = true;
      }
    } else if (hit) {
      if (pendingParent && !parentEmitted) {
        out.push(pendingParent);
        parentEmitted = true;
      }
      out.push(row);
    }
  }
  return out;
}
