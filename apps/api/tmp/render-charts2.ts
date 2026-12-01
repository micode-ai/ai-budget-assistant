import { writeFileSync } from 'fs';
import { buildChartSvg } from '../src/modules/charts/templates';
import { ChartRenderService } from '../src/modules/charts/chart-render.service';
import type { ChartContext } from '../src/modules/charts/chart-types';

const pl: ChartContext = { lang: 'pl', currency: 'PLN', locale: 'pl', fxApproximate: false };
const m = (label: string, income: number, expense: number) => ({ label, income, expense, net: income - expense });
const months = [m('cze', 9200, 7400), m('lip', 9200, 9650), m('sie', 8700, 6100), m('wrz', 9200, 8800), m('paź', 9800, 10450), m('lis', 4600, 3741)];
const net = months.reduce((s, x) => s + x.net, 0);
const rows = [['Biedronka', 1480.5, 31], ['Lidl', 920, 19], ['Żabka', 640.2, 13], ['Orlen', 520, 11], ['Allegro', 410, 9], ['Rossmann', 300, 6], ['Inne', 480, 11]].map(([name, amount, pct]) => ({ name: name as string, amount: amount as number, pct: pct as number }));
(async () => {
  const r = new ChartRenderService();
  const jobs: [string, any, ChartContext][] = [
    ['income-vs-expense', { kind: 'income_vs_expense', months, net }, pl],
    ['top-merchants', { kind: 'top_merchants', title: 'listopad 2026', total: 4750.7, rows, noMerchantAmount: 312.4 }, { ...pl, fxApproximate: true }],
  ];
  for (const [name, data, ctx] of jobs) writeFileSync(`tmp/samples/${name}.png`, await r.renderPng(buildChartSvg(data, ctx)));
})();
