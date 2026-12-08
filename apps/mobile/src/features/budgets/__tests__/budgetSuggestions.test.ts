import { buildSuggestionRows, selectBudgetsToCreate } from '../budgetSuggestions';

const s = (id: string, amount: number, alreadyBudgeted = false) => ({
  categoryId: id,
  categoryName: id,
  amount,
  monthsWithSpend: 3,
  alreadyBudgeted,
});

describe('budgetSuggestions', () => {
  it('drops budgeted and unknown categories', () => {
    const rows = buildSuggestionRows([s('a', 100), s('b', 50, true), s('c', 20)], (id) => id !== 'c');
    expect(rows.map((r) => r.categoryId)).toEqual(['a']);
    expect(rows[0]).toMatchObject({ checked: true, text: '100' });
  });

  it('creates only ticked rows with a positive parsed amount', () => {
    const rows = [
      { categoryId: 'a', categoryName: 'A', checked: true, text: '120' },
      { categoryId: 'b', categoryName: 'B', checked: false, text: '80' },
      { categoryId: 'c', categoryName: 'C', checked: true, text: 'x' },
      { categoryId: 'd', categoryName: 'D', checked: true, text: '0' },
    ];
    expect(selectBudgetsToCreate(rows, (t) => Number(t))).toEqual([
      { categoryId: 'a', categoryName: 'A', amount: 120 },
    ]);
  });
});
