import { writeFileSync } from 'fs';
import { buildChartSvg } from '../src/modules/charts/templates';
import { ChartRenderService } from '../src/modules/charts/chart-render.service';
import type { ChartContext, ChartData } from '../src/modules/charts/chart-types';

const pl: ChartContext = { lang: 'pl', currency: 'PLN', locale: 'pl', fxApproximate: false };
const charges: [string, string, string, number, 'subscription' | 'recurring'][] = [
  ['2026-12-01', '1 gru', 'Czynsz', 2400, 'recurring'],
  ['2026-12-03', '3 gru', 'Netflix', 49, 'subscription'],
  ['2026-12-05', '5 gru', 'Spotify Family', 29.99, 'subscription'],
  ['2026-12-08', '8 gru', 'Siłownia', 120, 'subscription'],
  ['2026-12-10', '10 gru', 'Internet światłowodowy', 69, 'recurring'],
  ['2026-12-15', '15 gru', 'Ubezpieczenie auta', 215.4, 'recurring'],
  ['2026-12-18', '18 gru', 'iCloud+', 4.99, 'subscription'],
];
const data: Record<string, ChartData> = {
  'upcoming-charges': {
    kind: 'upcoming_charges',
    total: 3480.38,
    rows: charges.map(([date, dateLabel, name, amount, source]) => ({ date, dateLabel, name, amount, source })),
    moreCount: 4,
  },
  'member-split': {
    kind: 'member_split',
    title: 'listopad 2026',
    total: 5480,
    rows: [
      { name: 'Michał', amount: 2900, pct: 53 },
      { name: 'Anna', amount: 2100.5, pct: 38 },
      { name: 'Staś', amount: 380, pct: 7 },
      { name: 'Babcia Ela', amount: 99.5, pct: 2 },
    ],
  },
  'goals-debts': {
    kind: 'goals_debts',
    goals: [
      { name: 'Wakacje w Grecji', current: 4200, target: 9000, pct: 47 },
      { name: 'Poduszka finansowa', current: 18000, target: 18000, pct: 100 },
      { name: 'Nowy laptop', current: 1100, target: 6500, pct: 17 },
    ],
    debts: {
      lentRemaining: 1800,
      borrowedRemaining: 650,
      top: [
        { name: 'Kuba', remaining: 1200, direction: 'lent' },
        { name: 'Marta', remaining: 650, direction: 'borrowed' },
        { name: 'Paweł', remaining: 600, direction: 'lent' },
      ],
    },
  },
};

(async () => {
  const r = new ChartRenderService();
  for (const [name, d] of Object.entries(data)) {
    writeFileSync(`tmp/samples/${name}.png`, await r.renderPng(buildChartSvg(d, pl)));
  }
})();
