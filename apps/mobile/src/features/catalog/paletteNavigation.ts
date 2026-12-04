/**
 * The desktop command palette's keyboard model (Ctrl/Cmd+K), kept pure so ↑/↓/Enter can be tested
 * without rendering (CI renders no components). The palette draws `buildPaletteItems` top to
 * bottom; one index is "active"; ↑/↓ move it with `movePaletteIndex`; Enter runs
 * `paletteEnterAction` for it.
 */
import type { CatalogTile } from './catalogModel';
import type { CatalogSearchResult, SettingsSearchItem } from './catalogSearch';
import type { HelpSearchResult } from '../../help/helpSearch';

export type PaletteItem =
  | { kind: 'feature'; tile: CatalogTile }
  | { kind: 'setting'; item: SettingsSearchItem }
  | { kind: 'help'; result: HelpSearchResult }
  /** The "Ask the assistant" footer: always last for a non-empty query, so a miss is never a dead end. */
  | { kind: 'ask'; query: string }
  /** The only row for an empty query: the whole catalog. */
  | { kind: 'browse' };

export type PaletteAction = { kind: 'route'; href: string } | { kind: 'ask'; query: string } | { kind: 'shareApp' };

export interface PaletteItemsInput {
  query: string;
  featureResults: readonly CatalogTile[];
  results: CatalogSearchResult;
}

/** Same sections and order as the phone's search results: Features, Settings, Help, then the footer. */
export function buildPaletteItems({ query, featureResults, results }: PaletteItemsInput): PaletteItem[] {
  const trimmed = query.trim();
  if (trimmed === '') return [{ kind: 'browse' }];
  return [
    ...featureResults.map((tile): PaletteItem => ({ kind: 'feature', tile })),
    ...results.settings.map((item): PaletteItem => ({ kind: 'setting', item })),
    ...results.help.map((result): PaletteItem => ({ kind: 'help', result })),
    { kind: 'ask', query: trimmed },
  ];
}

/**
 * The next active index after ↑ (`delta = -1`) or ↓ (`delta = 1`), wrapping at both ends. A stale
 * index from a longer list (the query just narrowed it) is clamped first; an empty list has none.
 */
export function movePaletteIndex(index: number, delta: 1 | -1, count: number): number {
  if (count <= 0) return -1;
  const current = Math.min(Math.max(index, 0), count - 1);
  return (current + delta + count) % count;
}

/** What Enter does on the item at `index`; `null` when there is nothing there. */
export function paletteEnterAction(items: readonly PaletteItem[], index: number): PaletteAction | null {
  const item = index >= 0 ? items[index] : undefined;
  if (!item) return null;
  switch (item.kind) {
    case 'feature':
      return { kind: 'route', href: item.tile.href };
    case 'setting':
      // The share row has no screen behind it; the phone results and the settings shell both run it.
      return item.item.key === 'shareApp' ? { kind: 'shareApp' } : { kind: 'route', href: item.item.route };
    case 'help':
      return { kind: 'route', href: `/help/${item.result.section.id}` };
    case 'ask':
      return { kind: 'ask', query: item.query };
    case 'browse':
      return { kind: 'route', href: '/features' };
  }
}

/** A React key per row that survives the list changing around it (never the row's index). */
export function paletteItemKey(item: PaletteItem): string {
  switch (item.kind) {
    case 'feature':
      return `feature:${item.tile.entry.id}`;
    case 'setting':
      return `setting:${item.item.key}`;
    case 'help':
      return `help:${item.result.section.id}`;
    case 'ask':
      return 'ask';
    case 'browse':
      return 'browse';
  }
}
