import type { ChartContext } from '../chart-types';
import type { AdhocSeries } from '../adhoc/adhoc-chart.types';
import { ChartRenderService } from '../chart-render.service';
import { buildAdhocBarsSvg } from './adhoc-bars.svg';
import { buildAdhocSvg } from './adhoc';

const ctx: ChartContext = { lang: 'en', currency: 'PLN', locale: 'en-US', fxApproximate: false };
const months: AdhocSeries = {
  measure: 'expense',
  form: 'bar',
  appliedForm: 'bar',
  appliedGroupBy: 'month',
  title: 'Groceries',
  subjectLabel: null,
  subjectKind: null,
  total: 1800,
  currency: 'PLN',
  rows: [
    { label: 'Sep', amount: 500, pct: 28 },
    { label: 'Oct', amount: 700, pct: 39 },
    { label: 'Nov', amount: 600, pct: 33 },
  ],
  fxApproximate: false,
  truncated: false,
  truncatedLimit: null,
  noMerchantAmount: 0,
  refundsNotNetted: false,
  matchedCount: null,
  startDate: '2026-09-01',
  endDate: '2026-11-30',
  alternatives: [],
};
const merchants: AdhocSeries = {
  ...months,
  appliedGroupBy: 'merchant',
  rows: [
    { label: 'Biedronka', amount: 1200, pct: 67 },
    { label: 'Lidl', amount: 600, pct: 33 },
  ],
};

describe('buildAdhocBarsSvg', () => {
  it('draws one vertical bar per time row', () => {
    const svg = buildAdhocBarsSvg(months, ctx);
    expect(svg.match(/data-bar="\d+"/g)).toHaveLength(3);
    for (const l of ['Sep', 'Oct', 'Nov']) expect(svg).toContain(`>${l}<`);
    expect(svg).toContain('ALL SPENDING · BY MONTH');
  });

  it('never draws a zero or negative bar width, even with hundreds of slots', () => {
    const rows = Array.from({ length: 300 }, (_, i) => ({ label: String(i), amount: 10, pct: 0 }));
    const svg = buildAdhocBarsSvg({ ...months, rows }, ctx);
    const widths = [...svg.matchAll(/<rect data-bar="\d+"[^>]*width="([^"]+)"/g)].map((m) => Number(m[1]));
    expect(widths).toHaveLength(300);
    for (const w of widths) expect(w).toBeGreaterThan(0);
    expect(svg).not.toMatch(/width="-/);
  });

  it('clamps a negative slot at the axis but labels the real value', () => {
    const rows = [
      { label: 'Sep', amount: 500, pct: 100 },
      { label: 'Oct', amount: -120, pct: 0 },
    ];
    const svg = buildAdhocBarsSvg({ ...months, rows }, ctx);
    const negativeBar = svg.match(/<rect data-bar="1"[^>]*>/)![0];
    expect(negativeBar).toContain('height="0.0"');
    expect(svg).not.toMatch(/height="-/);
    expect(svg).toMatch(/data-bar-label="1"[^>]*>-120</);
  });

  it('draws name groupings as ranked bars with amount and pct, plus the no-merchant footnote', () => {
    const svg = buildAdhocBarsSvg({ ...merchants, noMerchantAmount: 80 }, ctx);
    expect(svg).toContain('Biedronka');
    expect(svg).toContain('67%');
    expect(svg.match(/data-bar="\d+"/g)).toHaveLength(2);
    expect(svg).toMatch(/no merchant: PLN\s?80\.00/);
    expect(buildAdhocBarsSvg(merchants, ctx)).not.toContain('no merchant');
  });

  it('caps ranked rows at 7 and shows the approximation note', () => {
    const rows = Array.from({ length: 10 }, (_, i) => ({
      label: `M${i}`,
      amount: 100 - i,
      pct: 10,
    }));
    const svg = buildAdhocBarsSvg({ ...merchants, rows, fxApproximate: true }, ctx);
    expect(svg).toContain('data-bar="6"');
    expect(svg).not.toContain('data-bar="7"');
    expect(svg).toContain('approximate');
  });

  it('escapes the labels', () => {
    const svg = buildAdhocBarsSvg(
      { ...merchants, rows: [{ label: '<script>x</script>', amount: 1, pct: 100 }] },
      ctx
    );
    expect(svg).not.toContain('<script>');
  });

  it('draws seven weekday bars on the axis, a future row as a dashed outline with no value label', () => {
    const labels = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
    const rows = labels.map((label, i) => ({
      label,
      amount: i < 5 ? 100 + i : 0,
      pct: i < 5 ? 20 : 0,
      ...(i >= 5 ? { future: true } : {}),
    }));
    const svg = buildAdhocSvg(
      { ...months, appliedGroupBy: 'weekday', appliedForm: 'bar', rows },
      ctx
    );
    expect(svg).toContain('BY WEEKDAY');
    for (const l of labels) expect(svg).toContain(`>${l}<`);
    expect(svg.match(/data-bar="\d+"/g)).toHaveLength(5);
    expect(svg.match(/data-bar-future="\d+"/g)).toHaveLength(2);
    const outline = svg.match(/<rect data-bar-future="5"[^>]*>/)![0];
    expect(outline).toContain('fill="none"');
    expect(svg).not.toContain('data-bar-label="5"');
    expect(svg).not.toContain('data-bar-label="6"');
  });

  it('draws a real zero weekday as a labelled bar, not an outline', () => {
    const rows = ['Mo', 'Tu'].map((label, i) => ({ label, amount: i ? 0 : 50, pct: i ? 0 : 100 }));
    const svg = buildAdhocBarsSvg({ ...months, appliedGroupBy: 'weekday', rows }, ctx);
    expect(svg).toContain('data-bar="1"');
    expect(svg).toContain('data-bar-label="1"');
    expect(svg).not.toContain('data-bar-future');
  });

  it('prints the refunds note when refundsNotNetted', () => {
    const on = buildAdhocBarsSvg({ ...merchants, appliedGroupBy: 'item', refundsNotNetted: true }, ctx);
    expect(on).toContain('Refunds are not subtracted per item');
    expect(on).toContain('BY ITEM');
    expect(buildAdhocBarsSvg(merchants, ctx)).not.toContain('Refunds are not');
  });

  it('is accepted by resvg (time and name forms, negative slot)', async () => {
    const render = new ChartRenderService();
    for (const s of [
      months,
      merchants,
      { ...months, rows: [{ label: 'a', amount: -5, pct: 0 }, ...months.rows] },
    ]) {
      const png = await render.renderPng(buildAdhocSvg(s, ctx));
      expect([...png.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
    }
  });
});
