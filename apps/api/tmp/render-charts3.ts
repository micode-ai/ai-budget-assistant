import { writeFileSync } from 'fs';
import { buildChartSvg } from '../src/modules/charts/templates';
import { ChartRenderService } from '../src/modules/charts/chart-render.service';
import type { ChartContext } from '../src/modules/charts/chart-types';

const pl: ChartContext = { lang: 'pl', currency: 'PLN', locale: 'pl', fxApproximate: false };
// Nov 2026: Sunday the 1st .. Monday the 30th; "today" is the 18th.
const spend: Record<number, number> = {
  1: 42, 2: 118.5, 3: 0, 4: 64, 5: 230.9, 6: 12, 7: 389, 8: 96, 9: 150, 10: 0, 11: 77.3, 12: 45, 13: 210, 14: 455.2, 15: 38, 16: 0, 17: 120, 18: 33,
};
const weeks: any[][] = [];
for (let start = -5; start <= 30; start += 7) {
  const w: any[] = [];
  for (let d = 0; d < 7; d++) {
    const day = start + d;
    w.push(day < 1 || day > 30 ? null : { day, amount: day <= 18 ? (spend[day] ?? 0) : null });
  }
  weeks.push(w);
}
const total = Object.values(spend).reduce((s, v) => s + v, 0);
const rows = [
  ['Jedzenie', [980, 1010, 940, 1050, 1120, 1385], 1385],
  ['Transport', [420, 380, 450, 410, 395, 220], 220],
  ['Rozrywka', [150, 90, 310, 120, 80, 260], 260],
  ['Dom', [1800, 1800, 1850, 1800, 1800, 1800], 1800],
  ['Zdrowie', [0, 60, 0, 240, 0, 95], 95],
  ['Ubrania', [0, 0, 0, 0, 0, 0], 0],
].map(([name, points, latest]) => {
  const p = points as number[];
  const avg = p.slice(0, -1).reduce((s, v) => s + v, 0) / 5;
  return { name: name as string, points: p, latest: latest as number, changePct: avg > 0 ? Math.round((((latest as number) - avg) / avg) * 100) : null };
});
(async () => {
  const r = new ChartRenderService();
  const jobs: [string, any, ChartContext][] = [
    ['spending-calendar', { kind: 'spending_calendar', title: 'listopad 2026', total, weekdayLabels: ['pon', 'wt', 'śr', 'czw', 'pt', 'sob', 'niedz'], topWeekday: 5, topWeekdayName: 'sobota', topDayAmount: 455.2, weeks }, pl],
    ['category-trends', { kind: 'category_trends', total: 4015, monthLabel: 'listopad', monthLabels: ['cze', 'lip', 'sie', 'wrz', 'paź', 'lis'], rows }, { ...pl, fxApproximate: true }],
  ];
  for (const [name, data, ctx] of jobs) writeFileSync(`tmp/samples/${name}.png`, await r.renderPng(buildChartSvg(data, ctx)));
})();
