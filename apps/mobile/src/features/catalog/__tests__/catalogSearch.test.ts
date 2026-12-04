import {
  searchCatalog,
  SEARCH_CAPS,
  settingsKeywordsKey,
  createWordSplit,
  WORD_SPLIT_FALLBACK,
  type CatalogSearchInput,
} from '../catalogSearch';
import type { FeatureEntry } from '../featureRegistry';

const entry = (id: string) => ({ id }) as unknown as FeatureEntry;
const feat = (id: string, title: string, keywords = '', description = '') => ({
  entry: entry(id),
  title,
  description,
  keywords,
});
const base = (over: Partial<CatalogSearchInput>): CatalogSearchInput => ({
  query: '',
  features: [],
  settings: [],
  help: [],
  ...over,
});

describe('searchCatalog', () => {
  it('returns nothing for an empty or blank query', () => {
    const input = base({ features: [feat('a', 'Budgets')] });
    for (const q of ['', '   ']) {
      expect(searchCatalog({ ...input, query: q })).toEqual({ features: [], settings: [], help: [] });
    }
  });

  it('ranks title above keywords above description', () => {
    const r = searchCatalog(
      base({
        query: 'goal',
        features: [
          feat('desc', 'Other', '', 'a goal here'),
          feat('kw', 'Other2', 'goal, target'),
          feat('title', 'Goals'),
        ],
      })
    );
    expect(r.features.map((f) => (f as { id: string }).id)).toEqual(['title', 'kw', 'desc']);
  });

  it('matches by token prefix, not only whole words', () => {
    const r = searchCatalog(base({ query: 'рассроч', features: [feat('a', 'Рассрочка')] }));
    expect(r.features).toHaveLength(1);
  });

  it('ignores diacritics both ways', () => {
    const r = searchCatalog(base({ query: 'zakupy', features: [feat('a', 'Lista', 'zakupy, lista zakupów')] }));
    expect(r.features).toHaveLength(1);
    const r2 = searchCatalog(base({ query: 'zakupów', features: [feat('a', 'Lista', 'lista zakupow')] }));
    expect(r2.features).toHaveLength(1);
  });

  it('requires every token to match', () => {
    const r = searchCatalog(base({ query: 'shopping zzz', features: [feat('a', 'Shopping list')] }));
    expect(r.features).toHaveLength(0);
  });

  it('caps each section', () => {
    const features = Array.from({ length: 20 }, (_, i) => feat(`f${i}`, `Budget ${i}`));
    const settings = Array.from({ length: 20 }, (_, i) => ({
      key: `s${i}`, label: `Budget ${i}`, description: '', keywords: '', route: '/x',
    }));
    const help = Array.from({ length: 20 }, (_, i) => ({ id: `h${i}`, title: `Budget ${i}`, description: '', body: '' }));
    const r = searchCatalog(base({ query: 'budget', features, settings, help: help as never }));
    expect(r.features).toHaveLength(SEARCH_CAPS.features);
    expect(r.settings).toHaveLength(SEARCH_CAPS.settings);
    expect(r.help).toHaveLength(SEARCH_CAPS.help);
  });

  it('matches settings on keywords', () => {
    const r = searchCatalog(
      base({
        query: 'dark mode',
        settings: [{ key: 'appearance', label: 'Appearance', description: '', keywords: 'dark mode, theme', route: '/settings/appearance' }],
      })
    );
    expect(r.settings.map((s) => s.key)).toEqual(['appearance']);
  });

  it('builds the settings keywords key', () => {
    expect(settingsKeywordsKey('ai')).toBe('settingsKeywords.ai');
  });
});

describe('createWordSplit (Hermes fallback)', () => {
  it('falls back to whitespace + punctuation when the Unicode regex cannot be built', () => {
    const re = createWordSplit(() => {
      throw new SyntaxError('invalid flags');
    });
    expect(re).toBe(WORD_SPLIT_FALLBACK);
    expect('Кредит, raty—рассрочка «PIN» (dark/mode)!'.split(re).filter(Boolean)).toEqual([
      'Кредит',
      'raty',
      'рассрочка',
      'PIN',
      'dark',
      'mode',
    ]);
  });
  it('uses the Unicode regex when it can be built', () => {
    const re = createWordSplit();
    expect(re).not.toBe(WORD_SPLIT_FALLBACK);
    expect('Wpłać,kaucję'.split(re)).toEqual(['Wpłać', 'kaucję']);
  });
});
