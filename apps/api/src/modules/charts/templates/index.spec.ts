import { ChartContext, ChartData } from '../chart-types';
import { buildChartSvg } from './index';

const ctx: ChartContext = { lang: 'en', currency: 'USD', locale: 'en-US', fxApproximate: false };
const fixtures: ChartData[] = [
  {
    kind: 'spending_period',
    title: 't',
    total: 10,
    changePct: null,
    buckets: [{ label: '1', amount: 10, isToday: true }],
    average: 10,
    bucket: 'day',
    slotCount: 1,
  },
  {
    kind: 'month_vs_month',
    currentLabel: 'a',
    previousLabel: 'b',
    currentCumulative: [1, 2],
    previousCumulative: [1, 2, 3],
    dayOfMonth: 2,
    currentTotal: 2,
    previousToSameDay: 2,
  },
  { kind: 'by_category', title: 't', total: 1, rows: [{ name: 'a', amount: 1, pct: 100 }] },
  {
    kind: 'budgets',
    rows: [{ name: 'a', spent: 1, limit: 2, projected: 2, elapsedFraction: 0.5 }],
  },
  {
    kind: 'safe_to_spend',
    wallet: 1,
    obligations: 0,
    expectedIncome: 0,
    spendable: 1,
    perDay: 1,
    daysLeft: 1,
  },
  {
    kind: 'income_vs_expense',
    months: [{ label: 'Nov', income: 10, expense: 5, net: 5 }],
    net: 5,
  },
  {
    kind: 'top_merchants',
    title: 't',
    total: 1,
    rows: [{ name: 'a', amount: 1, pct: 100 }],
    noMerchantAmount: 0,
  },
];

describe('buildChartSvg', () => {
  it.each(fixtures.map((f) => [f.kind, f] as const))('dispatches %s', (_k, f) => {
    const svg = buildChartSvg(f, ctx);
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg.endsWith('</svg>')).toBe(true);
  });
});
