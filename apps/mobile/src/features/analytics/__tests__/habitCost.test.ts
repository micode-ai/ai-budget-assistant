import { buildHabits, type HabitRow } from '../habitCost';

const today = new Date(2026, 11, 3);
const daysAgo = (n: number) => new Date(2026, 11, 3 - n);

function coffee(count: number, step = 4, amount = 10, merchant = 'Coffee'): HabitRow[] {
  return Array.from({ length: count }, (_, i) => ({ merchant, amount, day: daysAgo(i * step) }));
}

describe('buildHabits', () => {
  it('finds a frequent small-ticket merchant and annualizes at pace', () => {
    const rows = [...coffee(20), ...Array.from({ length: 3 }, (_, i) => ({ merchant: 'Shop', amount: 200, day: daysAgo(i * 20) }))];
    const habits = buildHabits(rows, today);
    expect(habits).toHaveLength(1);
    expect(habits[0].merchant).toBe('Coffee');
    expect(habits[0].visits).toBe(20);
    expect(habits[0].total).toBe(200);
    expect(habits[0].yearly).toBeCloseTo((200 / 90) * 365);
    expect(habits[0].monthly).toBeCloseTo((200 / 90) * 30.4375);
  });

  it('needs enough visits and enough distinct weeks', () => {
    expect(buildHabits(coffee(11), today)).toHaveLength(0);
    // 15 purchases on only 3 distinct days in one week
    const clustered = Array.from({ length: 15 }, (_, i) => ({ merchant: 'Coffee', amount: 5, day: daysAgo(i % 3) }));
    expect(buildHabits(clustered, today)).toHaveLength(0);
  });

  it('ignores rows outside the 90-day window, future rows and blank merchants', () => {
    const rows: HabitRow[] = [
      ...coffee(12, 1).map((r) => ({ ...r, day: daysAgo(100 + (today.getTime() - r.day.getTime()) / 86400000) })),
      { merchant: ' ', amount: 5, day: daysAgo(1) },
      { merchant: 'Coffee', amount: 5, day: new Date(2026, 11, 10) },
    ];
    expect(buildHabits(rows, today)).toHaveLength(0);
  });

  it('merges spellings case-insensitively and labels with the most common one', () => {
    const rows = [...coffee(8, 5, 10, 'Costa'), ...coffee(6, 5, 10, 'COSTA ').map((r, i) => ({ ...r, day: daysAgo(i * 5 + 1) }))];
    const habits = buildHabits(rows, today);
    expect(habits[0].merchant).toBe('Costa');
    expect(habits[0].visits).toBe(14);
  });

  it('rejects a merchant whose median ticket is large versus everything else', () => {
    const rows = [...coffee(14, 6, 500, 'Landlord'), ...coffee(40, 2, 10, 'Bakery').map((r, i) => ({ ...r, day: daysAgo(i * 2) }))];
    const names = buildHabits(rows, today).map((h) => h.merchant);
    expect(names).toContain('Bakery');
    expect(names).not.toContain('Landlord');
  });

  it('sorts by yearly cost, largest first', () => {
    const rows = [...coffee(15, 5, 5, 'Small'), ...coffee(15, 5, 9, 'Bigger')];
    expect(buildHabits(rows, today).map((h) => h.merchant)).toEqual(['Bigger', 'Small']);
  });
});
