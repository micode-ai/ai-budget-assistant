import { buildWeekdayPattern } from '../weekdayPattern';

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day);

describe('buildWeekdayPattern', () => {
  // November 2026: Sundays 1, 8, 15, 22, 29; Mondays 2, 9, 16, 23, 30.
  const start = d(2026, 11, 1);
  const end = d(2026, 11, 30);
  const today = d(2026, 12, 3);

  it('averages per occurrence so a five-Sunday month is not biased', () => {
    const p = buildWeekdayPattern(
      [
        { day: d(2026, 11, 1), amount: 50 },
        { day: d(2026, 11, 8), amount: 50 },
        { day: d(2026, 11, 3), amount: 40 }, // Tuesday, 4 occurrences
      ],
      start, end, today,
    );
    const sun = p.days[6];
    const tue = p.days[1];
    expect(sun.occurrences).toBe(5);
    expect(sun.average).toBe(20);
    expect(tue.occurrences).toBe(4);
    expect(tue.average).toBe(10);
    expect(p.days[0].dayIndex).toBe(1); // Monday first
  });

  it('computes shares that sum to one and picks the heaviest average as peak', () => {
    const p = buildWeekdayPattern(
      [{ day: d(2026, 11, 7), amount: 31 }, { day: d(2026, 11, 2), amount: 69 }],
      start, end, today,
    );
    expect(p.days.reduce((a, x) => a + x.share, 0)).toBeCloseTo(1);
    expect(p.peak?.dayIndex).toBe(1);
    expect(p.peak?.share).toBeCloseTo(0.69);
  });

  it('does not count future days as occurrences', () => {
    const p = buildWeekdayPattern([{ day: d(2026, 11, 2), amount: 10 }], start, end, d(2026, 11, 9));
    expect(p.days[0].occurrences).toBe(2); // Mon 2, Mon 9
    expect(p.days[6].occurrences).toBe(2); // Sun 1, Sun 8
  });

  it('returns no peak and zero shares when nothing was spent', () => {
    const p = buildWeekdayPattern([{ day: d(2026, 11, 2), amount: 0 }], start, end, today);
    expect(p.peak).toBeNull();
    expect(p.days.every((x) => x.share === 0 && x.average === 0)).toBe(true);
  });
});
