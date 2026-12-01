import { writeFileSync } from 'fs';
import { buildChartSvg } from '../src/modules/charts/templates';
import { ChartRenderService } from '../src/modules/charts/chart-render.service';
import type { ChartContext, ChartData } from '../src/modules/charts/chart-types';

const pl: ChartContext = { lang: 'pl', currency: 'PLN', locale: 'pl', fxApproximate: false };
const cum = (n: number, k: number) => Array.from({ length: n }, (_, i) => (i + 1) * k);
const days = (n: number) => Array.from({ length: n }, (_, i) => String(i + 1));
const spend = (n: number, slots: number, extra: Partial<ChartData> = {}): ChartData => ({
  kind: 'spending_period',
  title: 'listopad 2026',
  total: 3735,
  changePct: 12,
  bucket: 'day',
  average: 128.8,
  slotCount: slots,
  slotLabels: days(slots),
  buckets: Array.from({ length: n }, (_, i) => ({ label: String(i + 1), amount: i % 5 === 0 ? 420 : 60 + i * 7, isToday: i === n - 1 })),
  ...extra,
} as ChartData);

const out: Record<string, [ChartData, ChartContext]> = {
  'spending-period': [spend(29, 30), pl],
  'spending-period-day2': [spend(2, 30, { total: 480, average: 240 }), pl],
  'month-vs-month': [{ kind: 'month_vs_month', currentLabel: 'listopad', previousLabel: 'październik', currentCumulative: cum(29, 129), previousCumulative: cum(30, 120), dayOfMonth: 29, currentTotal: 3741, previousToSameDay: 3480 }, pl],
  'by-category': [{ kind: 'by_category', title: 'listopad 2026', total: 3735, rows: [['Jedzenie', 1400, 37], ['Transport', 800, 21], ['Dom', 600, 16], ['Rozrywka', 400, 11], ['Zdrowie', 300, 8], ['Ubrania', 150, 4], ['Inne', 85, 3]].map(([name, amount, pct]) => ({ name: name as string, amount: amount as number, pct: pct as number })) }, pl],
  budgets: [{ kind: 'budgets', rows: [['Wszystko', 3200, 3000, 4100], ['Jedzenie', 1400, 1200, 1900], ['Transport', 800, 1000, 1100], ['Dom', 600, 900, 800], ['Rozrywka', 400, 600, 700], ['Zdrowie', 100, 500, 200]].map(([name, spent, limit, projected]) => ({ name: name as string, spent: spent as number, limit: limit as number, projected: projected as number, elapsedFraction: 0.65 })) }, { ...pl, fxApproximate: true }],
  'safe-to-spend': [{ kind: 'safe_to_spend', wallet: 5400, obligations: 1800, expectedIncome: 2500, spendable: 6100, perDay: 305, daysLeft: 20 }, pl],
  'safe-to-spend-1day': [{ kind: 'safe_to_spend', wallet: 5400, obligations: 1800, expectedIncome: 0, spendable: 3600, perDay: 3600, daysLeft: 1 }, pl],
};

(async () => {
  const r = new ChartRenderService();
  for (const [name, [d, c]] of Object.entries(out)) {
    writeFileSync(`tmp/samples/${name}.png`, await r.renderPng(buildChartSvg(d, c)));
    console.log('wrote', name);
  }
})();
