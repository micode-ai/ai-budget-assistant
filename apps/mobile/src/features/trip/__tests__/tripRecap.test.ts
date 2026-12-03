import { buildRecapFooter, buildRecapLines, buildRecapText } from '../tripRecap';
import type { TripRecap } from '@budget/shared-types';

const t = ((k: string) => k) as never;
const recap: TripRecap = {
  currencyCode: 'EUR',
  fxApproximate: false,
  total: 500,
  memberCount: 2,
  dayCount: 4,
  perPerson: 250,
  perPersonPerDay: 62.5,
  biggestDay: { date: '2026-07-02', amount: 400 },
  topCategories: [{ name: 'Hotel', amount: 300, percent: 60 }],
  expenseCount: 3,
};

describe('trip recap card', () => {
  it('has total, per-person, per-day, biggest day and category lines', () => {
    expect(buildRecapLines(recap, t)).toHaveLength(5);
  });
  it('omits the biggest-day line when there is none', () => {
    expect(buildRecapLines({ ...recap, biggestDay: null }, t)).toHaveLength(4);
  });
  it('flags approximate figures in the footer', () => {
    expect(buildRecapFooter({ ...recap, fxApproximate: true }, t)).toBe('trip.recapApproximate');
    expect(buildRecapFooter(recap, t)).toBe('trip.recapFooter');
  });
  it('text fallback ends with the link', () => {
    expect(buildRecapText(recap, t, 'Italy', 'https://x.y').endsWith('https://x.y')).toBe(true);
  });
});
