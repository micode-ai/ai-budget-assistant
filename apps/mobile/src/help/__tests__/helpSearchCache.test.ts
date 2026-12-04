import type { HelpSection } from '../content';

import { normalizeForSearch } from '../../features/catalog/catalogText';
import { searchHelpSections } from '../helpSearch';

jest.mock('../../features/catalog/catalogText', () => {
  const actual = jest.requireActual('../../features/catalog/catalogText');
  return { ...actual, normalizeForSearch: jest.fn(actual.normalizeForSearch) };
});

const mockNormalize = normalizeForSearch as jest.Mock;

describe('searchHelpSections caching', () => {
  const sections: HelpSection[] = [
    { id: 'a', title: 'Budgets', description: 'Limits', body: 'Create a **budget** and track it.' },
    { id: 'b', title: 'Receipts', description: 'Camera', body: 'A deposit (kaucja) is tracked.' },
  ];

  it('normalises each section once; a later keystroke normalises only the query', () => {
    searchHelpSections(sections, 'kaucja');
    mockNormalize.mockClear();
    const again = searchHelpSections(sections, 'kaucj');
    expect(mockNormalize).toHaveBeenCalledTimes(1);
    expect(mockNormalize).toHaveBeenCalledWith('kaucj');
    expect(again[0].snippet).toContain('kaucja');
  });

  it('new section objects (a language switch) are indexed afresh', () => {
    const copy = sections.map((s) => ({ ...s, body: s.body.replace('kaucja', 'zastaw') }));
    const r = searchHelpSections(copy, 'zastaw');
    expect(r.map((x) => x.section.id)).toEqual(['b']);
  });
});
