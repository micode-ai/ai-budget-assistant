import { buildBudgetSuggestions, median, roundFriendly } from './budget-suggestions';

describe('budget-suggestions', () => {
  it('median ignores a one-off month', () => {
    expect(median([100, 120, 900])).toBe(120);
    expect(median([100, 200])).toBe(150);
  });

  it('rounds to friendly numbers', () => {
    expect(roundFriendly(0)).toBe(0);
    expect(roundFriendly(23)).toBe(25);
    expect(roundFriendly(137)).toBe(140);
    expect(roundFriendly(433)).toBe(450);
    expect(roundFriendly(2340)).toBe(2300);
    expect(roundFriendly(7120)).toBe(7000);
  });

  it('skips rare categories and zero medians, sorts desc', () => {
    const monthly = new Map<string, number[]>([
      ['food', [400, 450, 500]],
      ['gift', [0, 0, 300]],
      ['fun', [60, 0, 80]],
      ['tiny', [1, 1, 0]],
    ]);
    const res = buildBudgetSuggestions(monthly);
    expect(res.map((r) => r.categoryId)).toEqual(['food', 'fun']);
    expect(res[0]).toEqual({ categoryId: 'food', amount: 450, monthsWithSpend: 3 });
    expect(res[1].amount).toBe(60);
  });
});
