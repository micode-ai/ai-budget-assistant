import { buildTransactionShareText, DEFAULT_SHARE_OPTIONS } from '../transactionShare';

const labels = { category: 'Category', note: 'Note', items: 'Items', footer: 'via AI Budget' };
const tx = {
  merchant: 'Pizzeria',
  amount: 84,
  currencyCode: 'PLN',
  date: new Date(2026, 11, 20),
  categoryName: 'Dining',
  notes: 'private joke',
  items: [{ description: 'Pizza', quantity: 2, totalPrice: 60 }],
};

describe('buildTransactionShareText', () => {
  it('hides category and note by default and never leaks them', () => {
    const s = buildTransactionShareText(tx, DEFAULT_SHARE_OPTIONS, labels);
    expect(s).toContain('Pizzeria');
    expect(s).toContain('Pizza ×2');
    expect(s).not.toContain('Dining');
    expect(s).not.toContain('private joke');
    expect(s.endsWith('via AI Budget')).toBe(true);
  });
  it('includes category and note when opted in', () => {
    const s = buildTransactionShareText(tx, { ...DEFAULT_SHARE_OPTIONS, hideCategory: false, hideNote: false }, labels);
    expect(s).toContain('Category: Dining');
    expect(s).toContain('Note: private joke');
  });
  it('omits items when switched off and falls back to description', () => {
    const s = buildTransactionShareText({ ...tx, merchant: '', description: 'Dinner' }, { ...DEFAULT_SHARE_OPTIONS, includeItems: false }, labels);
    expect(s.split('\n')[0]).toBe('Dinner');
    expect(s).not.toContain('Items');
  });
  it('caps long item lists', () => {
    const items = Array.from({ length: 20 }, (_, i) => ({ description: `I${i}`, quantity: 1, totalPrice: 1 }));
    expect(buildTransactionShareText({ ...tx, items }, DEFAULT_SHARE_OPTIONS, labels)).toContain('… +5');
  });
});
