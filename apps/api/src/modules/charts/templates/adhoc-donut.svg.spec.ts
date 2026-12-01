import type { ChartContext } from '../chart-types';
import type { AdhocSeries } from '../adhoc/adhoc-chart.types';
import { ChartRenderService } from '../chart-render.service';
import { buildAdhocDonutSvg } from './adhoc-donut.svg';
import { buildAdhocSvg } from './adhoc';

const ctx: ChartContext = { lang: 'en', currency: 'PLN', locale: 'en-US', fxApproximate: false };
const series: AdhocSeries = {
  measure: 'expense',
  form: 'pie',
  appliedForm: 'pie',
  appliedGroupBy: 'category',
  title: 'Renovation',
  subjectLabel: 'Renovation',
  subjectKind: 'project',
  total: 1000,
  currency: 'PLN',
  rows: [
    { label: 'Materials', amount: 600, pct: 60 },
    { label: 'Labour', amount: 300, pct: 30 },
    { label: 'Other', amount: 100, pct: 10 },
  ],
  fxApproximate: false,
  truncated: false,
  truncatedLimit: null,
  noMerchantAmount: 0,
  refundsNotNetted: false,
  matchedCount: null,
  startDate: '2026-11-01',
  endDate: '2026-11-30',
  alternatives: [],
};

const kickerOf = (svg: string): string =>
  svg.match(/letter-spacing="[\d.]+">([^<]*)<\/text><text/)![1];

describe('buildAdhocDonutSvg', () => {
  it('lists item and member names in the legend, with the unnamed fallback and the refunds note', () => {
    const item: AdhocSeries = {
      ...series,
      appliedGroupBy: 'item',
      refundsNotNetted: true,
      rows: [
        { label: 'Milk', amount: 600, pct: 60 },
        { label: '', amount: 400, pct: 40 },
      ],
    };
    const svg = buildAdhocSvg(item, ctx);
    expect(svg).toContain('BY ITEM');
    expect(svg).toContain('Milk');
    expect(svg).toContain('Unnamed item');
    expect(svg).toContain('Refunds are not subtracted per item');
    const member = buildAdhocSvg(
      { ...series, appliedGroupBy: 'member', rows: [{ label: 'Anna', amount: 700, pct: 70 }, { label: '', amount: 300, pct: 30 }] },
      ctx
    );
    expect(member).toContain('BY MEMBER');
    expect(member).toContain('Anna');
    expect(member).toContain('Former member');
  });

  it('draws one slice and one legend row with its pct per row', () => {
    const svg = buildAdhocDonutSvg(series, ctx);
    expect(svg.match(/<path data-slice="\d+"/g)).toHaveLength(3);
    expect(svg.match(/<g data-legend="\d+"/g)).toHaveLength(3);
    for (const pct of ['60%', '30%', '10%']) expect(svg).toContain(pct);
    expect(kickerOf(svg)).toBe('“RENOVATION” · BY CATEGORY');
    // The title is not repeated: kicker = what, sub line = when.
    expect(svg).not.toContain('Project “Renovation”');
    expect(svg).toContain(' – ');
  });

  it('escapes a hostile label and truncates a 40-char one', () => {
    const rows = [
      { label: '<script>alert(1)</script>', amount: 50, pct: 50 },
      { label: 'x'.repeat(40), amount: 50, pct: 50 },
    ];
    const svg = buildAdhocDonutSvg({ ...series, rows }, ctx);
    expect(svg).not.toContain('<script>');
    expect(svg).toContain('&lt;script&gt;');
    expect(svg).not.toContain('x'.repeat(40));
    expect(svg).toContain('x'.repeat(21) + '…');
  });

  it('notes truncation, the text-search match count, and the no-merchant spend', () => {
    const svg = buildAdhocDonutSvg(
      { ...series, truncated: true, truncatedLimit: 1500, matchedCount: 12, noMerchantAmount: 250 },
      ctx
    );
    expect(svg).toContain('12 purchases');
    expect(svg).toContain('Based on the latest 1500');
    expect(svg).toMatch(/no merchant: PLN\s?250\.00/);
    // The row cap hit on a text subject: the cap that hit, not the one the subject kind suggests.
    expect(
      buildAdhocDonutSvg({ ...series, truncated: true, truncatedLimit: 5000, matchedCount: 12 }, ctx)
    ).toContain('Based on the latest 5000');
    expect(buildAdhocDonutSvg({ ...series, truncated: true, truncatedLimit: 5000 }, ctx)).toContain(
      'Based on the latest 5000'
    );
    expect(buildAdhocDonutSvg(series, ctx)).not.toContain('Based on the latest');
  });

  it('renders the approximation footer note only when needed', () => {
    expect(buildAdhocDonutSvg(series, ctx)).not.toContain('approximate');
    expect(buildAdhocDonutSvg({ ...series, fxApproximate: true }, ctx)).toContain('approximate');
  });

  it('names an emptied label and the whole account when there is no subject', () => {
    const svg = buildAdhocDonutSvg(
      {
        ...series,
        subjectLabel: null,
        subjectKind: null,
        rows: [
          { label: '🛒', amount: 50, pct: 50 },
          { label: 'B', amount: 50, pct: 50 },
        ],
      },
      ctx
    );
    expect(svg).toContain('Uncategorized');
    expect(svg).toContain('ALL SPENDING · BY CATEGORY');
  });

  it('falls back to ranked bars for a one-row pie', () => {
    const svg = buildAdhocSvg({ ...series, rows: [series.rows[0]] }, ctx);
    expect(svg).not.toContain('data-slice');
    expect(svg).toContain('data-bar="0"');
  });

  describe('kicker fallbacks (budget 33 chars)', () => {
    const ru = { ...ctx, lang: 'ru' };
    it('keeps the kind wording when everything fits', () => {
      expect(kickerOf(buildAdhocDonutSvg({ ...series, subjectLabel: 'Ремонт' }, ru))).toBe(
        'ПРОЕКТ «РЕМОНТ» · ПО КАТЕГОРИЯМ'
      );
    });

    it('drops the kind wording, keeping the name and the grouping', () => {
      const coffee = {
        ...series,
        subjectKind: 'text' as const,
        subjectLabel: 'кофе',
        appliedGroupBy: 'week' as const,
      };
      expect(kickerOf(buildAdhocDonutSvg(coffee, ru))).toBe('«КОФЕ» · ПО НЕДЕЛЯМ');
    });

    it('cuts a long name to at least 8 chars before touching the grouping, then drops the grouping', () => {
      const long = 'N'.repeat(60);
      const k = kickerOf(buildAdhocDonutSvg({ ...series, subjectLabel: long }, ctx));
      expect(k).toMatch(/^“N{7,}…” · BY CATEGORY$/);
      expect(Array.from(k).length).toBeLessThanOrEqual(33);
      // A long grouping phrase leaves no room for 8 name chars: the grouping goes, the name stays.
      const noRoom = kickerOf(
        buildAdhocDonutSvg({ ...series, subjectLabel: long, appliedGroupBy: 'subcategory' }, ctx)
      );
      expect(noRoom).toMatch(/^“N{7,}…” · BY SUBCATEGORY$|^“N+…?”$/);
      expect(Array.from(noRoom).length).toBeLessThanOrEqual(33);
      const tooLong = kickerOf(
        buildAdhocDonutSvg({ ...series, subjectLabel: long }, { ...ctx, lang: 'ru' })
      );
      expect(Array.from(tooLong).length).toBeLessThanOrEqual(33);
      expect(tooLong).toContain('…');
    });
  });

  it('is accepted by resvg', async () => {
    const png = await new ChartRenderService().renderPng(buildAdhocSvg(series, ctx));
    expect([...png.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
  });
});
