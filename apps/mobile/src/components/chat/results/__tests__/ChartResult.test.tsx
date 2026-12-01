// CI renders no components (no react-test-renderer), so this pins the pure model
// the card is built on plus the Share call contract of chartsApi.
import type { AdhocSeries } from '@budget/shared-types';
import { chartsApi } from '../../../../services/charts.api';
import {
  chartNotes,
  chartPoints,
  chartRefusalCode,
  drawChartFailureCode,
  formatChartAmount,
  isClarification,
  shareChart,
} from '../chartResultModel';

const series = (over: Partial<AdhocSeries> = {}): AdhocSeries =>
  ({
    measure: 'expense',
    form: 'pie',
    appliedForm: 'pie',
    appliedGroupBy: 'category',
    title: 'Spending',
    subjectLabel: null,
    subjectKind: null,
    total: 30,
    currency: 'EUR',
    rows: [
      { label: 'Food', amount: 20, pct: 66.7 },
      { label: 'Fun', amount: 10, pct: 33.3 },
    ],
    fxApproximate: false,
    truncated: false,
    truncatedLimit: null,
    noMerchantAmount: 0,
    refundsNotNetted: false,
    matchedCount: null,
    startDate: '2026-01-01',
    endDate: '2026-01-31',
    alternatives: [],
    ...over,
  }) as AdhocSeries;

describe('chart result model', () => {
  it('maps one point per server row with value = amount, in order', () => {
    expect(chartPoints(series())).toEqual([
      { label: 'Food', value: 20 },
      { label: 'Fun', value: 10 },
    ]);
  });

  it('maps a weekday series in row order, a future row as a muted zero', () => {
    const s = series({
      appliedGroupBy: 'weekday',
      appliedForm: 'bar',
      rows: [
        { label: 'Mon', amount: 5, pct: 100 },
        { label: 'Tue', amount: 0, pct: 0, future: true },
      ],
    });
    const pts = chartPoints(s);
    expect(pts.map((p) => p.label)).toEqual(['Mon', 'Tue']);
    expect(pts[0].color).toBeUndefined();
    expect(pts[1]).toMatchObject({ value: 0 });
    expect(pts[1].color).toBeDefined();
  });

  it('flags the refunds note only when the server says so', () => {
    expect(chartNotes(series({ appliedGroupBy: 'item', refundsNotNetted: true })).refundsNotNetted).toBe(true);
    expect(chartNotes(series()).refundsNotNetted).toBe(false);
  });

  it('formats amounts like the category breakdown card', () => {
    expect(formatChartAmount(20, 'EUR')).toBe('20.00 EUR');
  });

  it('derives notes from fxApproximate, truncatedLimit, matchedCount and noMerchantAmount', () => {
    expect(chartNotes(series())).toEqual({ approx: false, truncated: null, matched: null, noMerchant: null, refundsNotNetted: false });
    expect(
      chartNotes(series({ fxApproximate: true, truncated: true, truncatedLimit: 1500, matchedCount: 7, noMerchantAmount: 12.5 })),
    ).toEqual({ approx: true, truncated: 1500, matched: 7, noMerchant: 12.5, refundsNotNetted: false });
    // The cap comes from the server, not from whether the subject was a text search.
    expect(chartNotes(series({ truncated: true, truncatedLimit: 5000, matchedCount: 7 })).truncated).toBe(5000);
    expect(chartNotes(series({ truncated: true, truncatedLimit: 5000 })).truncated).toBe(5000);
  });

  it('the no-store note amount uses the card formatter', () => {
    const notes = chartNotes(series({ appliedGroupBy: 'merchant', noMerchantAmount: 87.5 }));
    expect(formatChartAmount(notes.noMerchant!, 'EUR')).toBe('87.50 EUR');
  });

  it('detects a clarification', () => {
    expect(isClarification({ needsClarification: true, names: ['a'] })).toBe(true);
    expect(isClarification({ series: series() })).toBe(false);
  });

  it('reads the refusal code, never an unknown string', () => {
    expect(chartRefusalCode('no_data', { refusal: 'no_data' })).toBe('no_data');
    expect(chartRefusalCode('tier_required', undefined)).toBe('tier_required');
    expect(chartRefusalCode('boom', undefined)).toBeNull();
  });

  it('maps the app-level failure codes chart_failed and invalid_request', () => {
    expect(chartRefusalCode('chart_failed', { refusal: 'chart_failed' })).toBe('chart_failed');
    expect(chartRefusalCode('invalid_request', { refusal: 'invalid_request' })).toBe('invalid_request');
  });

  it('a failed draw_chart always gets a chart code: raw error text falls back to chart_failed', () => {
    expect(drawChartFailureCode('TypeError: x is undefined', undefined)).toBe('chart_failed');
    expect(drawChartFailureCode(undefined, undefined)).toBe('chart_failed');
    expect(drawChartFailureCode('rate_limited', { refusal: 'rate_limited' })).toBe('rate_limited');
  });
});

describe('chartsApi.adhocImage', () => {
  const spec = { measure: 'expense', subjectKind: 'category', groupBy: 'category', form: 'pie', period: 'this_month' } as never;

  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
  });

  it('POSTs the spec and returns the blob', async () => {
    const blob = { size: 1 };
    const fetchMock = jest.fn().mockResolvedValue({ ok: true, blob: async () => blob });
    (global as { fetch: unknown }).fetch = fetchMock;
    await expect(chartsApi.adhocImage(spec)).resolves.toBe(blob);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/charts\/adhoc\/image$/);
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual(spec);
  });

  it('throws an error carrying status and code on a 403', async () => {
    (global as { fetch: unknown }).fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({ code: 'TIER_REQUIRED' }),
    });
    await expect(chartsApi.adhocImage(spec)).rejects.toMatchObject({ status: 403, code: 'TIER_REQUIRED' });
  });
});

describe('shareChart', () => {
  const spec = { measure: 'expense' } as never;
  const blob = { size: 1 } as Blob;
  const img = jest.fn();
  const share = jest.fn();
  beforeEach(() => {
    img.mockReset().mockResolvedValue(blob);
    share.mockReset().mockResolvedValue({ status: 'shared' });
  });

  it('shares the image as chart.png', async () => {
    await expect(shareChart(spec, { adhocImage: img, shareFile: share })).resolves.toBe('ok');
    expect(img).toHaveBeenCalledWith(spec);
    expect(share).toHaveBeenCalledWith(blob, 'chart.png');
  });

  it('maps a 403 TIER_REQUIRED to upgrade', async () => {
    img.mockRejectedValue(Object.assign(new Error('x'), { status: 403, code: 'TIER_REQUIRED' }));
    await expect(shareChart(spec, { adhocImage: img, shareFile: share })).resolves.toBe('upgrade');
    expect(share).not.toHaveBeenCalled();
  });

  it('maps other errors and a share error to failed', async () => {
    img.mockRejectedValueOnce(Object.assign(new Error('x'), { status: 422 }));
    await expect(shareChart(spec, { adhocImage: img, shareFile: share })).resolves.toBe('failed');
    share.mockResolvedValue({ status: 'error', error: 'nope' });
    await expect(shareChart(spec, { adhocImage: img, shareFile: share })).resolves.toBe('failed');
  });

  it('is silent when the user cancels', async () => {
    share.mockResolvedValue({ status: 'cancelled' });
    await expect(shareChart(spec, { adhocImage: img, shareFile: share })).resolves.toBe('cancelled');
  });
});
