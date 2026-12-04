import { searchHelpSections } from '../helpSearch';
import type { HelpSection } from '../content';

function section(overrides: Partial<HelpSection> & { id: string }): HelpSection {
  return {
    title: 'Untitled',
    description: 'No description',
    body: 'No body',
    ...overrides,
  };
}

describe('searchHelpSections', () => {
  const sections: HelpSection[] = [
    section({
      id: 'a-budgets',
      title: 'Budgets',
      description: 'Set spending limits per category',
      body: 'Create a budget and track progress toward it.',
    }),
    section({
      id: 'b-receipts',
      title: 'Scanning receipts',
      description: 'Use your camera to log an expense',
      body: 'Every receipt line item can carry a deposit (kaucja) amount that is tracked separately from the item price.',
    }),
    section({
      id: 'c-anchor',
      title: 'Financial month',
      description: 'Pick an anchor day for your budgets to start counting the month from',
      body: 'The anchor day shifts every period boundary.',
    }),
  ];

  it('returns every section, in original order, tier "none" for an empty query', () => {
    const result = searchHelpSections(sections, '');
    expect(result.map((r) => r.section.id)).toEqual(['a-budgets', 'b-receipts', 'c-anchor']);
    expect(result.every((r) => r.tier === 'none' && r.snippet === null)).toBe(true);
  });

  it('returns every section, unchanged, for a whitespace-only query', () => {
    const result = searchHelpSections(sections, '   ');
    expect(result.map((r) => r.section.id)).toEqual(['a-budgets', 'b-receipts', 'c-anchor']);
  });

  it('ranks a description match above a body-only match for the same query', () => {
    // "anchor" is absent from c-anchor's title ("Financial month") but present
    // in both its description and its body — description tier wins over body.
    const result = searchHelpSections(sections, 'anchor');
    expect(result).toHaveLength(1);
    expect(result[0].section.id).toBe('c-anchor');
    expect(result[0].tier).toBe('description');
    expect(result[0].snippet).toBeNull();
  });

  it('matches on the title when the query is present there', () => {
    const result = searchHelpSections(sections, 'financial month');
    expect(result).toHaveLength(1);
    expect(result[0].section.id).toBe('c-anchor');
    expect(result[0].tier).toBe('title');
  });

  it('falls back to a body match with a snippet when title/description miss', () => {
    const result = searchHelpSections(sections, 'kaucja');
    expect(result).toHaveLength(1);
    expect(result[0].section.id).toBe('b-receipts');
    expect(result[0].tier).toBe('body');
    expect(result[0].snippet).toContain('kaucja');
  });

  it('truncates the snippet with an ellipsis on both sides when the match is mid-body', () => {
    const long = section({
      id: 'd-long',
      title: 'Long article',
      description: 'no match here',
      body: `${'x'.repeat(100)} needle ${'y'.repeat(100)}`,
    });
    const result = searchHelpSections([long], 'needle');
    expect(result[0].snippet).toMatch(/^…x+ needle y+…$/);
  });

  it('is case-insensitive', () => {
    const result = searchHelpSections(sections, 'BUDGETS');
    expect(result.map((r) => r.section.id)).toContain('a-budgets');
  });

  it('returns an empty array when nothing matches', () => {
    const result = searchHelpSections(sections, 'zzz-not-present');
    expect(result).toEqual([]);
  });

  it('groups results by tier: all title matches, then description, then body', () => {
    const mixed: HelpSection[] = [
      section({ id: 'body-only', title: 'X', description: 'Y', body: 'shared word here' }),
      section({ id: 'title-match', title: 'shared word', description: 'Y', body: 'Z' }),
      section({ id: 'desc-match', title: 'X', description: 'shared word', body: 'Z' }),
    ];
    const result = searchHelpSections(mixed, 'shared word');
    expect(result.map((r) => r.section.id)).toEqual(['title-match', 'desc-match', 'body-only']);
  });

  it('finds a section whose title has diacritics from a query without them', () => {
    const pl = [section({ id: 'zakupy', title: 'Lista zakupów', description: 'x', body: 'y' })];
    expect(searchHelpSections(pl, 'zakupow').map((r) => r.section.id)).toEqual(['zakupy']);
  });

  it('cuts the snippet from the original body text', () => {
    const pl = [section({ id: 'k', title: 'X', description: 'Y', body: 'Wpłać kaucję za butelkę' })];
    expect(searchHelpSections(pl, 'wplac')[0].snippet).toBe('Wpłać kaucję za butelkę');
  });
});

describe('help snippets strip markdown', () => {
  function body(text: string) {
    return [section({ id: 'm', title: 'X', description: 'Y', body: text })];
  }

  it('drops headings, emphasis, quotes and link targets', () => {
    const r = searchHelpSections(
      body('## Deposits\n\n> **Kaucja** is tracked [separately](https://example.com/x).'),
      'kaucja'
    );
    expect(r[0].snippet).toBe('Deposits Kaucja is tracked separately.');
  });

  it('drops table pipes and separator rows', () => {
    const r = searchHelpSections(body('| Field | Meaning |\n|---|:---:|\n| kaucja | deposit |'), 'kaucja');
    expect(r[0].snippet).toBe('Field Meaning kaucja deposit');
  });

  it('still answers when the query only matches inside markdown syntax', () => {
    const r = searchHelpSections(body('See [the guide](https://example.com/needle) for more.'), 'needle');
    expect(r).toHaveLength(1);
    expect(r[0].tier).toBe('body');
    expect(r[0].snippet).not.toContain('](');
  });
});

describe('stripMarkdown', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { stripMarkdown } = require('../helpSearch') as typeof import('../helpSearch');

  it.each([
    ['# Title', 'Title'],
    ['### Sub title', 'Sub title'],
    ['- item one', 'item one'],
    ['1. first', 'first'],
    ['> quoted', 'quoted'],
    ['**bold** and *italic* and __under__ and `code`', 'bold and italic and under and code'],
    ['![receipt](img.png) photo', 'receipt photo'],
    ['[link text](https://x.y)', 'link text'],
    ['line<br>break', 'line break'],
    ['keep snake_case_words', 'keep snake_case_words'],
    ['---', ''],
  ])('%j → %j', (input, expected) => {
    expect(stripMarkdown(input).replace(/\s+/g, ' ').trim()).toBe(expected);
  });
});
