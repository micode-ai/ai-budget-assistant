import type { AffordabilityVerdict, WishlistItem } from '@budget/shared-types';
import {
  displayStatus,
  formatTimeLeft,
  parseCustomDays,
  parsePrice,
  savedEntries,
  splitOpenItems,
  verdictText,
  waitLabel,
  waitProgress,
} from '../wishlistDisplay';

/** A fake `t` that shows the key and its options, so assertions read the composition. */
const t = (key: string, opts?: Record<string, unknown>) =>
  opts ? `${key.replace('wishlist.', '')}(${Object.values(opts).join(',')})` : key.replace('wishlist.', '');

const NOW = Date.parse('2026-12-03T12:00:00Z');
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

function item(over: Partial<WishlistItem>): WishlistItem {
  return {
    id: 'w1',
    accountId: 'a1',
    name: 'Headphones',
    price: 100,
    currency: 'PLN',
    waitHours: 168,
    remindAt: new Date(NOW + DAY).toISOString(),
    status: 'WAITING',
    createdAt: new Date(NOW - 6 * DAY).toISOString(),
    ...over,
  };
}

describe('formatTimeLeft', () => {
  const at = (ms: number) => new Date(NOW + ms).toISOString();

  it('shows days and hours, dropping a zero second unit', () => {
    expect(formatTimeLeft(at(3 * DAY + 4 * HOUR + 30 * MIN), NOW, t)).toBe('unitDays(3) unitHours(4)');
    expect(formatTimeLeft(at(2 * DAY + 10 * MIN), NOW, t)).toBe('unitDays(2)');
  });

  it('shows hours and minutes under a day, minutes under an hour', () => {
    expect(formatTimeLeft(at(5 * HOUR + 12 * MIN), NOW, t)).toBe('unitHours(5) unitMinutes(12)');
    expect(formatTimeLeft(at(5 * HOUR), NOW, t)).toBe('unitHours(5)');
    expect(formatTimeLeft(at(12 * MIN + 5000), NOW, t)).toBe('unitMinutes(12)');
  });

  it('reads under a minute as "less than a minute", and an ended wait as null', () => {
    expect(formatTimeLeft(at(30_000), NOW, t)).toBe('lessThanMinute');
    expect(formatTimeLeft(at(0), NOW, t)).toBeNull();
    expect(formatTimeLeft(at(-HOUR), NOW, t)).toBeNull();
    expect(formatTimeLeft('not a date', NOW, t)).toBeNull();
  });
});

describe('displayStatus / splitOpenItems', () => {
  it('treats a WAITING row past its remindAt as ready (the cron runs hourly)', () => {
    expect(displayStatus(item({ remindAt: new Date(NOW - MIN).toISOString() }), NOW)).toBe('ready');
    expect(displayStatus(item({}), NOW)).toBe('waiting');
    expect(displayStatus(item({ status: 'READY', remindAt: new Date(NOW + DAY).toISOString() }), NOW)).toBe('ready');
  });

  it('splits open items soonest-first and ignores decided ones', () => {
    const a = item({ id: 'a', remindAt: new Date(NOW + 2 * DAY).toISOString() });
    const b = item({ id: 'b', remindAt: new Date(NOW + DAY).toISOString() });
    const c = item({ id: 'c', status: 'READY', remindAt: new Date(NOW - DAY).toISOString() });
    const d = item({ id: 'd', status: 'DROPPED' });
    const { waiting, ready } = splitOpenItems([a, b, c, d], NOW);
    expect(waiting.map((i) => i.id)).toEqual(['b', 'a']);
    expect(ready.map((i) => i.id)).toEqual(['c']);
  });
});

describe('waitProgress', () => {
  it('is the elapsed share of the wait, clamped to 0..1', () => {
    expect(waitProgress({ waitHours: 24, remindAt: new Date(NOW + 6 * HOUR).toISOString() }, NOW)).toBeCloseTo(0.75);
    expect(waitProgress({ waitHours: 24, remindAt: new Date(NOW - HOUR).toISOString() }, NOW)).toBe(1);
    expect(waitProgress({ waitHours: 24, remindAt: new Date(NOW + 48 * HOUR).toISOString() }, NOW)).toBe(0);
  });
});

describe('form parsing', () => {
  it('parseCustomDays accepts whole days 1..365 only', () => {
    expect(parseCustomDays('14')).toBe(14);
    expect(parseCustomDays(' 365 ')).toBe(365);
    expect(parseCustomDays('0')).toBeNull();
    expect(parseCustomDays('366')).toBeNull();
    expect(parseCustomDays('1.5')).toBeNull();
    expect(parseCustomDays('')).toBeNull();
  });

  it('parsePrice accepts a comma decimal and at most two decimals', () => {
    expect(parsePrice('199,99')).toBe(199.99);
    expect(parsePrice('1 299.5')).toBe(1299.5);
    expect(parsePrice('0')).toBeNull();
    expect(parsePrice('1.999')).toBeNull();
    expect(parsePrice('-5')).toBeNull();
    expect(parsePrice('abc')).toBeNull();
  });
});

describe('waitLabel', () => {
  it('uses the preset label, else days or hours', () => {
    expect(waitLabel(168, t)).toBe('wait7d');
    expect(waitLabel(14 * 24, t)).toBe('waitDays(14)');
    expect(waitLabel(5, t)).toBe('waitHours(5)');
  });
});

describe('verdictText', () => {
  const base: AffordabilityVerdict = {
    affordable: true,
    amount: 100,
    currencyCode: 'PLN',
    safeToSpendToday: 200,
    amountInBase: 100,
    reasonCode: 'within_safe',
    baseCurrency: 'PLN',
  };
  const fmt = (iso: string) => `D:${iso}`;

  it('maps every reason code to one neutral line', () => {
    expect(verdictText(base, t, fmt)).toBe('verdictWithinSafe');
    expect(verdictText({ ...base, reasonCode: 'within_available_tight' }, t, fmt)).toBe('verdictTight');
    expect(verdictText({ ...base, affordable: false, reasonCode: 'over_available' }, t, fmt)).toBe('verdictOver');
    expect(
      verdictText({ ...base, reasonCode: 'delays_goal', goalImpact: { goalName: 'Trip', slipDays: 3 } }, t, fmt),
    ).toBe('verdictDelaysGoal(Trip,3)');
    expect(verdictText({ ...base, reasonCode: 'wait_until_income', suggestedDate: '2026-12-10' }, t, fmt)).toBe(
      'verdictAfterIncome(D:2026-12-10)',
    );
    expect(verdictText({ ...base, reasonCode: 'wait_until_income' }, t, fmt)).toBe('verdictAfterIncomeNoDate');
    expect(verdictText({ ...base, reasonCode: 'currency_unconvertible' }, t, fmt)).toBe('verdictNoRate(PLN)');
  });

  it('shows nothing without a verdict', () => {
    expect(verdictText(null, t, fmt)).toBeNull();
    expect(verdictText(undefined, t, fmt)).toBeNull();
  });
});

describe('savedEntries', () => {
  it('keeps currencies apart, drops zeros, largest first', () => {
    expect(savedEntries({ PLN: 120, EUR: 300, USD: 0 })).toEqual([
      { currency: 'EUR', amount: 300 },
      { currency: 'PLN', amount: 120 },
    ]);
    expect(savedEntries(undefined)).toEqual([]);
  });
});
