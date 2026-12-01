import { computeEmergencyRunway } from '@budget/shared-utils';

const now = new Date(2026, 11, 15); // 15 Dec 2026

describe('computeEmergencyRunway', () => {
  it('divides balance by the 3-month average, ignoring the partial current month', () => {
    const r = computeEmergencyRunway({
      liquidBalance: 3000,
      now,
      spends: [
        { amount: 1000, date: new Date(2026, 8, 5) },
        { amount: 1000, date: new Date(2026, 9, 5) },
        { amount: 1000, date: new Date(2026, 10, 5) },
        { amount: 9999, date: new Date(2026, 11, 2) },
      ],
    });
    expect(r.avgMonthlySpend).toBe(1000);
    expect(r.runwayMonths).toBe(3);
    expect(r.status).toBe('solid');
    expect(r.target6).toBe(6000);
  });

  it('does not divide a young account by months it did not exist', () => {
    const r = computeEmergencyRunway({
      liquidBalance: 600,
      now,
      spends: [{ amount: 1200, date: new Date(2026, 10, 3) }],
    });
    expect(r.monthsObserved).toBe(1);
    expect(r.runwayMonths).toBe(0.5);
    expect(r.status).toBe('low');
  });

  it('is insufficient with only current-month spending', () => {
    const r = computeEmergencyRunway({ liquidBalance: 500, now, spends: [{ amount: 50, date: new Date(2026, 11, 1) }] });
    expect(r.runwayMonths).toBeNull();
    expect(r.status).toBe('insufficient_data');
  });

  it('clamps a negative balance to zero months and skips bad rows', () => {
    const r = computeEmergencyRunway({
      liquidBalance: -200,
      now,
      spends: [
        { amount: 100, date: new Date(2026, 10, 1) },
        { amount: -5, date: new Date(2026, 10, 2) },
        { amount: 10, date: 'nonsense' },
      ],
    });
    expect(r.runwayMonths).toBe(0);
  });
});
