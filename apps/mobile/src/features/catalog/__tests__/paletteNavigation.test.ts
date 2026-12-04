import {
  buildPaletteItems,
  movePaletteIndex,
  paletteEnterAction,
  paletteItemKey,
  type PaletteItem,
} from '../paletteNavigation';
import type { CatalogTile } from '../catalogModel';
import type { CatalogSearchResult, SettingsSearchItem } from '../catalogSearch';
import type { HelpSearchResult } from '../../../help/helpSearch';

const tile = (id: string): CatalogTile => ({
  entry: { id, group: 'capture', icon: 'star-outline', route: `/${id}` },
  href: `/${id}`,
  status: { used: false, isNew: false, isPro: false },
});
const setting = (key: string, route = `/settings/${key}`): SettingsSearchItem => ({
  key,
  label: key,
  description: '',
  keywords: '',
  route,
});
const help = (id: string): HelpSearchResult =>
  ({ section: { id, title: id, description: '', content: '' }, tier: 'title' }) as unknown as HelpSearchResult;
const results = (over: Partial<CatalogSearchResult> = {}): CatalogSearchResult => ({
  features: [],
  settings: [],
  help: [],
  ...over,
});

describe('buildPaletteItems', () => {
  it('flattens features, then settings, then help, then the ask footer last', () => {
    const items = buildPaletteItems({
      query: ' budget ',
      featureResults: [tile('a'), tile('b')],
      results: results({ settings: [setting('ai')], help: [help('05-budgets')] }),
    });
    expect(items.map((i) => i.kind)).toEqual(['feature', 'feature', 'setting', 'help', 'ask']);
    expect(items[items.length - 1]).toEqual({ kind: 'ask', query: 'budget' });
  });

  it('with no results and a non-empty query, offers only the ask footer', () => {
    const items = buildPaletteItems({ query: 'zzz', featureResults: [], results: results() });
    expect(items).toEqual([{ kind: 'ask', query: 'zzz' }]);
  });

  it('with an empty query, offers only "browse all features" — never an ask footer for nothing', () => {
    const items = buildPaletteItems({ query: '   ', featureResults: [], results: results() });
    expect(items).toEqual([{ kind: 'browse' }]);
  });
});

describe('movePaletteIndex', () => {
  it('↓ from the last item wraps to the first', () => {
    expect(movePaletteIndex(4, 1, 5)).toBe(0);
  });
  it('↑ from the first item wraps to the last', () => {
    expect(movePaletteIndex(0, -1, 5)).toBe(4);
  });
  it('moves one step inside the list', () => {
    expect(movePaletteIndex(1, 1, 5)).toBe(2);
    expect(movePaletteIndex(3, -1, 5)).toBe(2);
  });
  it('an index left over from a longer list is clamped before moving', () => {
    expect(movePaletteIndex(9, 1, 3)).toBe(0);
    expect(movePaletteIndex(9, -1, 3)).toBe(1);
  });
  it('an empty list has no active index', () => {
    expect(movePaletteIndex(0, 1, 0)).toBe(-1);
  });
});

describe('paletteEnterAction', () => {
  const items: PaletteItem[] = buildPaletteItems({
    query: 'rent',
    featureResults: [tile('budgets')],
    results: results({
      settings: [setting('ai'), setting('shareApp', '/settings')],
      help: [help('05-budgets')],
    }),
  });

  it('Enter on the footer index yields the ask action with the trimmed query', () => {
    expect(paletteEnterAction(items, items.length - 1)).toEqual({ kind: 'ask', query: 'rent' });
  });
  it('Enter on a feature opens its href', () => {
    expect(paletteEnterAction(items, 0)).toEqual({ kind: 'route', href: '/budgets' });
  });
  it('Enter on a setting opens its route; the share-app row runs its action instead', () => {
    expect(paletteEnterAction(items, 1)).toEqual({ kind: 'route', href: '/settings/ai' });
    expect(paletteEnterAction(items, 2)).toEqual({ kind: 'shareApp' });
  });
  it('Enter on a help hit opens that help section', () => {
    expect(paletteEnterAction(items, 3)).toEqual({ kind: 'route', href: '/help/05-budgets' });
  });
  it('Enter on "browse all" opens the catalog', () => {
    expect(paletteEnterAction([{ kind: 'browse' }], 0)).toEqual({ kind: 'route', href: '/features' });
  });
  it('an out-of-range index does nothing', () => {
    expect(paletteEnterAction(items, -1)).toBeNull();
    expect(paletteEnterAction(items, items.length)).toBeNull();
  });
});

describe('paletteItemKey', () => {
  it('is unique per row and does not depend on position, even when a feature and a setting share an id', () => {
    const items = buildPaletteItems({
      query: 'ai',
      featureResults: [tile('ai'), tile('groups')],
      results: results({ settings: [setting('ai'), setting('groups')], help: [help('ai')] }),
    });
    const keys = items.map(paletteItemKey);
    expect(new Set(keys).size).toBe(keys.length);
    const narrowed = buildPaletteItems({ query: 'ai', featureResults: [tile('groups')], results: results() });
    expect(paletteItemKey(narrowed[0])).toBe(keys[1]);
  });
});
