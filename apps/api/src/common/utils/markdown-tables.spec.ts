import { markdownTablesToLists } from './markdown-tables';

describe('markdownTablesToLists', () => {
  it('turns a table into a bold header line and one bullet per row', () => {
    const md = [
      'W kategorii wydano 519580.78 PLN:',
      '',
      '| Дата       | Описание                  | Сумма (PLN) |',
      '|------------|---------------------------|-------------|',
      '| 2026-12-06 | Benzyna Artsiom           | 70.00       |',
      '| 2026-11-30 | Leroy Merlin Rumia (3 items) | 179.80  |',
      '',
      'Итого: 249.80',
    ].join('\n');
    expect(markdownTablesToLists(md)).toBe(
      [
        'W kategorii wydano 519580.78 PLN:',
        '',
        '**Дата · Описание · Сумма (PLN)**',
        '• 2026-12-06 · Benzyna Artsiom · 70.00',
        '• 2026-11-30 · Leroy Merlin Rumia (3 items) · 179.80',
        '',
        'Итого: 249.80',
      ].join('\n')
    );
  });

  it('handles tables without outer pipes and alignment colons', () => {
    expect(markdownTablesToLists('a | b\n:--- | ---:\n1 | 2')).toBe('**a · b**\n• 1 · 2');
  });

  it('drops empty cells', () => {
    expect(markdownTablesToLists('| a | | b |\n|---|---|---|\n| 1 | | 2 |')).toBe('**a · b**\n• 1 · 2');
  });

  it('leaves text without a separator row untouched', () => {
    const md = 'Wybierz: kawa | herbata\n- punkt';
    expect(markdownTablesToLists(md)).toBe(md);
  });

  it('does not treat a horizontal rule under a piped line as a table', () => {
    const md = 'kawa | herbata\n---\nkoniec';
    expect(markdownTablesToLists(md)).toBe(md);
  });

  it('leaves tables inside code fences alone', () => {
    const md = '```\n| a | b |\n|---|---|\n| 1 | 2 |\n```';
    expect(markdownTablesToLists(md)).toBe(md);
  });

  it('converts two tables in one message', () => {
    const md = '| a |\n|---|\n| 1 |\n\ntext\n\n| b |\n|---|\n| 2 |';
    expect(markdownTablesToLists(md)).toBe('**a**\n• 1\n\ntext\n\n**b**\n• 2');
  });
});
