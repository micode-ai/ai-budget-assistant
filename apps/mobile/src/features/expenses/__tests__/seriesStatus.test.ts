import { seriesStatus } from '../seriesStatus';

const row = (id: string, date: Date, recurringEndsOn: string | null) => ({
  id,
  recurringId: 'r1',
  recurringPeriod: 'monthly' as const,
  recurringEndsOn,
  date,
  isDeleted: false,
});

describe('seriesStatus', () => {
  const older = row('a', new Date(2026, 0, 5, 12), '2026-06-30');
  const latest = row('b', new Date(2026, 1, 5, 12), '2026-06-30');

  it('counts the due dates still ahead, from the latest row', () => {
    const status = seriesStatus(older, [older, latest], new Date(2026, 1, 10));
    expect(status.left).toBe(4);
    expect(status.anchor).toEqual(new Date(2026, 1, 5));
  });

  it('moves the anchor up to today when nothing was recorded for months', () => {
    expect(seriesStatus(latest, [], new Date(2026, 7, 10)).anchor).toEqual(new Date(2026, 7, 5));
  });

  it('is zero once the end has passed and null without an end', () => {
    expect(seriesStatus(latest, [], new Date(2026, 7, 1)).left).toBe(0);
    expect(seriesStatus(row('c', latest.date, null), [], new Date(2026, 1, 10)).left).toBeNull();
  });

  it('returns to the 31st after a payment on the last day of February', () => {
    const jan = row('a', new Date(2027, 0, 31, 12), '2027-04-30');
    const feb = row('b', new Date(2027, 1, 28, 12), '2027-04-30');
    expect(seriesStatus(feb, [jan, feb], new Date(2027, 2, 31)).anchor).toEqual(new Date(2027, 2, 31));
    expect(seriesStatus(feb, [jan, feb], new Date(2027, 2, 30))).toMatchObject({ anchor: new Date(2027, 1, 28), left: 2 });
  });
});
