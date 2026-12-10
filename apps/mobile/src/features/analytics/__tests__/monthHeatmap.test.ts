import { buildMonthHeatmap, levelFor, median } from '../monthHeatmap';

describe('monthHeatmap', () => {
  const start = new Date(2026, 10, 1); // Sun 1 Nov 2026
  const end = new Date(2026, 10, 30);
  const today = new Date(2026, 11, 5);

  it('pads the first week to Monday and fills 7-wide rows', () => {
    const h = buildMonthHeatmap([], start, end, today);
    expect(h.weeks.every((w) => w.length === 7)).toBe(true);
    expect(h.weeks[0].slice(0, 6).every((c) => c === null)).toBe(true);
    expect(h.weeks[0][6]?.day).toBe(1);
  });

  it('shades against the median so one huge day does not flatten the rest', () => {
    const rows = [
      { date: '2026-11-02', amount: 10 },
      { date: '2026-11-03', amount: 10 },
      { date: '2026-11-04', amount: 12 },
      { date: '2026-11-05', amount: 5000 },
    ];
    const h = buildMonthHeatmap(rows, start, end, today);
    const cells = h.weeks.flat().filter(Boolean) as { day: number; level: number }[];
    expect(cells.find((c) => c.day === 2)!.level).toBe(2);
    expect(cells.find((c) => c.day === 5)!.level).toBe(4);
    expect(h.peak?.day).toBe(5);
    expect(h.activeDays).toBe(4);
    expect(h.noSpendDays).toBe(26);
  });

  it('draws future days empty and never counts them as no-spend', () => {
    const h = buildMonthHeatmap([], start, end, new Date(2026, 10, 10));
    expect(h.noSpendDays).toBe(10);
    expect(h.weeks.flat().find((c) => c?.day === 20)?.future).toBe(true);
  });

  it('levelFor and median basics', () => {
    expect(median([1, 3])).toBe(2);
    expect(levelFor(0, 5)).toBe(0);
    expect(levelFor(1, 0)).toBe(4);
    expect(levelFor(2, 4)).toBe(1);
  });
});
