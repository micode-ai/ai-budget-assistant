import type { ChartContext } from '../chart-types';
import type { AdhocSeries } from '../adhoc/adhoc-chart.types';
import { ChartRenderService } from '../chart-render.service';
import { buildAdhocLineSvg } from './adhoc-line.svg';
import { buildAdhocSvg } from './adhoc';

const ctx: ChartContext = { lang: 'en', currency: 'PLN', locale: 'en-US', fxApproximate: false };
const series: AdhocSeries = {
  measure: 'expense',
  form: 'line',
  appliedForm: 'line',
  appliedGroupBy: 'day',
  title: 'This month',
  subjectLabel: 'Costa',
  subjectKind: 'merchant',
  total: 90,
  currency: 'PLN',
  // Day 3 of a 30-day month: only elapsed slots are present.
  rows: [
    { label: '1', amount: 10, pct: 11 },
    { label: '2', amount: 30, pct: 33 },
    { label: '3', amount: 50, pct: 56 },
  ],
  fxApproximate: false,
  truncated: false,
  truncatedLimit: null,
  noMerchantAmount: 0,
  refundsNotNetted: false,
  matchedCount: 4,
  startDate: '2026-11-01',
  endDate: '2026-11-30',
  alternatives: [],
};

const polylineYs = (svg: string): number[] =>
  svg
    .match(/<polyline points="([^"]+)"/)![1]
    .split(' ')
    .map((p) => Number(p.split(',')[1]));

describe('buildAdhocLineSvg', () => {
  it('draws one polyline with a point per elapsed row and none for future slots', () => {
    const svg = buildAdhocLineSvg(series, ctx);
    expect(svg.match(/<polyline /g)).toHaveLength(1);
    expect(polylineYs(svg)).toHaveLength(3);
    expect(svg.match(/data-point="\d+"/g)).toHaveLength(3);
    expect(svg).toContain('4 purchases');
    expect(svg).toContain('MERCHANT “COSTA” · BY DAY');
  });

  it('keeps a negative slot on the axis and labels the real value', () => {
    const rows = [
      { label: '1', amount: 40, pct: 100 },
      { label: '2', amount: -15, pct: 0 },
    ];
    const svg = buildAdhocLineSvg({ ...series, rows }, ctx);
    const ys = polylineYs(svg);
    const axisY = Number(svg.match(/<line x1="[^"]+" x2="[^"]+" y1="([^"]+)"/)![1]);
    expect(ys[1]).toBeCloseTo(axisY, 1);
    expect(svg).toMatch(/data-point-label="1"[^>]*>-15</);
  });

  it('puts the label of a local minimum below its point and a peak above', () => {
    const rows = [
      { label: '1', amount: 50, pct: 40 },
      { label: '2', amount: 20, pct: 20 },
      { label: '3', amount: 50, pct: 40 },
    ];
    const svg = buildAdhocLineSvg({ ...series, rows }, ctx);
    const num = (re: RegExp) => Number(svg.match(re)![1]);
    const cy = (i: number) => num(new RegExp(`data-point="${i}" cx="[^"]+" cy="([^"]+)"`));
    const ly = (i: number) => num(new RegExp(`data-point-label="${i}" x="[^"]+" y="([^"]+)"`));
    expect(ly(1)).toBeGreaterThan(cy(1));
    expect(ly(0)).toBeLessThan(cy(0));
  });

  it('puts a minimum on the zero line below its dot, clear of the axis labels', () => {
    const rows = [
      { label: '1', amount: 10, pct: 50 },
      { label: '2', amount: -5, pct: 0 },
      { label: '3', amount: 10, pct: 50 },
    ];
    const svg = buildAdhocLineSvg({ ...series, rows }, ctx);
    const num = (re: RegExp) => Number(svg.match(re)![1]);
    const axisY = num(/<line x1="[^"]+" x2="[^"]+" y1="([^"]+)"/);
    const label = num(/data-point-label="1" x="[^"]+" y="([^"]+)"/);
    const tick = num(/<text x="[^"]+" y="([^"]+)" text-anchor="middle" font-size="[^"]+" fill="#6B7190">2</);
    const fontSize = 8.5 * 3.6;
    expect(label).toBeGreaterThan(axisY + 0.2 * fontSize); // below the dot and the axis line
    expect(tick - fontSize).toBeGreaterThan(label); // the label's baseline clears the x label's top
  });

  it('is accepted by resvg, including a flat and a single-point line', async () => {
    const render = new ChartRenderService();
    for (const rows of [
      series.rows,
      series.rows.map((r) => ({ ...r, amount: 10 })),
      [series.rows[0]],
    ]) {
      const png = await render.renderPng(buildAdhocSvg({ ...series, rows }, ctx));
      expect([...png.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
    }
  });
});
