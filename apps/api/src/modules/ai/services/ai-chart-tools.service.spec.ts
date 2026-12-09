import { Logger } from '@nestjs/common';
import type { ChartRequest as SharedChartRequest } from '@budget/shared-types';
import type { ChartType } from '../../charts/chart-types';
import { CHART_TIER } from '../../charts/charts.service';
import { PICKER_PERIODS, PICKER_TYPES } from '../../charts/chart-sender.registry';
import type { AdhocChartService } from '../../charts/adhoc/adhoc-chart.service';
import type { AdhocSeries } from '../../charts/adhoc/adhoc-chart.types';
import {
  AiChartToolsService,
  CHART_PERIODS,
  CHART_TYPES,
  drawChartHistoryNote,
  drawChartNarration,
} from './ai-chart-tools.service';
import { AI_TOOL_DEFINITIONS, AI_WRITE_ACTION_TYPES } from './ai-tool-schemas';

describe('AiChartToolsService.executeShowChart', () => {
  const svc = new AiChartToolsService({} as AdhocChartService);

  it('is a read tool (viewers may use it), not a write action', () => {
    expect((AI_WRITE_ACTION_TYPES as readonly string[]).includes('show_chart')).toBe(false);
    expect(AI_TOOL_DEFINITIONS.some((t) => t.function.name === 'show_chart')).toBe(true);
  });

  it('returns the validated request as an attachment plus a figure-free summary', async () => {
    const r = await svc.executeShowChart({
      type: 'by_category',
      period: 'last_month',
      junk: 1,
      startDate: '2026-01-01',
    });
    expect(r.success).toBe(true);
    const data = r.data as { summary: string; attachment: unknown };
    expect(data.attachment).toEqual({
      kind: 'chart',
      request: { type: 'by_category', period: 'last_month' },
    });
    expect(data.summary).not.toMatch(/by_category|last_month|_/);
    expect(data.summary).not.toMatch(/\d{2,}/);
  });

  it('accepts the two newer chart types', async () => {
    for (const type of ['income_vs_expense', 'top_merchants']) {
      const r = await svc.executeShowChart({ type, period: 'this_month' });
      expect(r.success).toBe(true);
      expect((r.data as any).attachment.request).toEqual({ type, period: 'this_month' });
    }
  });

  it('the schema description names both newer charts', () => {
    const d = AI_TOOL_DEFINITIONS.find((t) => t.function.name === 'show_chart')!.function.description!;
    expect(d).toContain('income_vs_expense');
    expect(d).toContain('top_merchants');
  });

  it('passes dates through only for custom', async () => {
    const r = await svc.executeShowChart({
      type: 'spending_period',
      period: 'custom',
      startDate: '2026-01-01',
      endDate: '2026-02-01',
    });
    expect((r.data as any).attachment.request).toEqual({
      type: 'spending_period',
      period: 'custom',
      startDate: '2026-01-01',
      endDate: '2026-02-01',
    });
  });

  it('rejects an invalid enum with an error result and no attachment', async () => {
    for (const args of [
      { type: 'pie', period: 'this_month' },
      { type: 'budgets', period: 'forever' },
      {},
    ]) {
      const r = await svc.executeShowChart(args);
      expect(r.success).toBe(false);
      expect(r.data?.attachment).toBeUndefined();
      expect(r.errorMessage).toBeTruthy();
    }
  });
});

// Compile-time: the shared-types union and the API ChartType must be mutually assignable.
type Mutual<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const chartTypeParity: Mutual<SharedChartRequest['type'], ChartType> = true;

describe('show_chart enums stay in step across the AI schema, the validator and the charts module', () => {
  const schema = AI_TOOL_DEFINITIONS.find((t) => t.function.name === 'show_chart')!.function
    .parameters as {
    properties: { type: { enum: string[] }; period: { enum: string[] } };
  };
  const sorted = (a: readonly string[]) => [...a].sort();

  it('chart types', () => {
    expect(chartTypeParity).toBe(true);
    expect(sorted(schema.properties.type.enum)).toEqual(sorted(CHART_TYPES));
    expect(sorted(Object.keys(CHART_TIER))).toEqual(sorted(CHART_TYPES));
    expect(sorted(PICKER_TYPES.map((x) => x.type))).toEqual(sorted(CHART_TYPES));
  });

  it('chart periods (the picker offers every preset; custom is chat-only)', () => {
    expect(sorted(schema.properties.period.enum)).toEqual(sorted(CHART_PERIODS));
    expect(sorted([...PICKER_PERIODS.map((p) => p.period), 'custom'])).toEqual(
      sorted(CHART_PERIODS)
    );
  });
});

const SERIES: AdhocSeries = {
  measure: 'expense',
  form: 'pie',
  appliedForm: 'pie',
  appliedGroupBy: 'merchant',
  title: 'Car',
  subjectLabel: 'Car',
  subjectKind: 'project',
  total: 1234.5,
  currency: 'PLN',
  rows: [{ label: 'Orlen', amount: 1234.5, pct: 100 }],
  fxApproximate: false,
  truncated: false,
  truncatedLimit: null,
  noMerchantAmount: 0,
  refundsNotNetted: false,
  matchedCount: null,
  startDate: '2026-11-01',
  endDate: '2026-11-30',
  alternatives: [{ kind: 'tag', name: 'car' }],
};

describe('AiChartToolsService.executeDrawChart', () => {
  const getSeries = jest.fn();
  const svc = new AiChartToolsService({ getSeries } as unknown as AdhocChartService);
  beforeEach(() => getSeries.mockReset());

  it('is a read tool, not a write action', () => {
    expect((AI_WRITE_ACTION_TYPES as readonly string[]).includes('draw_chart')).toBe(false);
    expect(AI_TOOL_DEFINITIONS.some((t) => t.function.name === 'draw_chart')).toBe(true);
  });

  it('rejects args normalizeSpec cannot accept without touching the service', async () => {
    const r = await svc.executeDrawChart({ groupBy: 'bogus' }, 'acc-1', 'u-1');
    expect(r).toEqual({
      actionType: 'draw_chart',
      success: false,
      errorMessage: 'invalid_request',
      data: { refusal: 'invalid_request' },
    });
    expect(getSeries).not.toHaveBeenCalled();
  });

  it('a throwing getSeries becomes the fixed chart_failed code, logged as a warning, error text never returned', async () => {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    getSeries.mockRejectedValue(new Error('connect ECONNREFUSED 10.0.0.5:5432 secret-host'));
    const r = await svc.executeDrawChart({ groupBy: 'month' }, 'acc-1', 'u-1');
    expect(r).toEqual({
      actionType: 'draw_chart',
      success: false,
      errorMessage: 'chart_failed',
      data: { refusal: 'chart_failed' },
    });
    expect(warn).toHaveBeenCalled();
    const n = drawChartNarration(r, true);
    expect(JSON.stringify(n)).not.toMatch(/ECONNREFUSED|secret-host/);
    expect(n.chartDrawn).toBe(false);
    warn.mockRestore();
  });

  it('passes the chat account/user (never tool args) and returns the series with the attachment', async () => {
    getSeries.mockResolvedValue({ ok: true, series: SERIES });
    const r = await svc.executeDrawChart(
      { groupBy: 'merchant', subject: ' Car ', period: 'this_month', accountId: 'evil', userId: 'evil' },
      'acc-1',
      'u-1'
    );
    const spec = { measure: 'expense', subject: 'Car', subjectKind: 'auto', groupBy: 'merchant', form: 'pie', period: 'this_month' };
    expect(getSeries).toHaveBeenCalledWith('u-1', 'acc-1', spec);
    expect(r).toEqual({
      actionType: 'draw_chart',
      success: true,
      data: { series: SERIES, attachment: { kind: 'adhoc_chart', spec } },
    });
  });

  it('a clarification carries the names and no attachment', async () => {
    getSeries.mockResolvedValue({ ok: false, needsClarification: true, names: ['Car', 'Car loan'] });
    const r = await svc.executeDrawChart({ groupBy: 'month', subject: 'car' }, 'acc-1', 'u-1');
    expect(r.success).toBe(true);
    expect(r.data).toEqual({ needsClarification: true, names: ['Car', 'Car loan'] });
  });

  it('a refusal is an error result carrying the refusal code', async () => {
    getSeries.mockResolvedValue({ ok: false, refusal: 'tier_required' });
    const r = await svc.executeDrawChart({ groupBy: 'month', measure: 'income' }, 'acc-1', 'u-1');
    expect(r).toEqual({
      actionType: 'draw_chart',
      success: false,
      errorMessage: 'tier_required',
      data: { refusal: 'tier_required' },
    });
  });
});

describe('draw_chart schema', () => {
  const fn = AI_TOOL_DEFINITIONS.find((t) => t.function.name === 'draw_chart')!.function;
  const props = (fn.parameters as { properties: Record<string, { enum?: string[] }> }).properties;

  it('lists exactly the MVP enums and accepts no amount, id, colour or count', () => {
    expect(props.measure.enum).toEqual(['expense', 'income']);
    expect(props.subjectKind.enum).toEqual(['auto', 'project', 'category', 'tag', 'merchant', 'text']);
    expect(props.groupBy.enum).toEqual(['category', 'subcategory', 'merchant', 'item', 'weekday', 'member', 'day', 'week', 'month']);
    expect(props.form.enum).toEqual(['pie', 'bar', 'line']);
    expect(props.period.enum).toEqual([
      'this_week',
      'this_month',
      'last_month',
      'last_3_months',
      'this_year',
      'all_time',
      'custom',
    ]);
    expect(Object.keys(props).sort()).toEqual(
      ['endDate', 'form', 'groupBy', 'measure', 'period', 'startDate', 'subject', 'subjectKind'].sort()
    );
  });

  it('show_chart points subject and income questions at draw_chart', () => {
    const d = AI_TOOL_DEFINITIONS.find((t) => t.function.name === 'show_chart')!.function.description!;
    expect(d).toMatch(/for a specific subject or for income use draw_chart/i);
  });
});

describe('drawChartNarration', () => {
  const ok = { actionType: 'draw_chart' as const, success: true, data: { series: SERIES, attachment: {} } };

  it('bots: the labels, grouping, alternatives, match count and dates, but no figure', () => {
    const n = drawChartNarration(ok, true);
    expect(n).toMatchObject({
      subjectLabel: 'Car',
      appliedGroupBy: 'merchant',
      alternatives: [{ kind: 'tag', name: 'car' }],
      matchedCount: null,
      startDate: '2026-11-01',
      endDate: '2026-11-30',
    });
    expect('matchedCount' in n).toBe(true);
    for (const k of ['total', 'amount', 'rows', 'currency']) expect(n).not.toHaveProperty(k);
    expect(JSON.stringify(n)).not.toContain('1234');
  });

  it('app: adds the total and its currency, never the rows', () => {
    const n = drawChartNarration(ok, false);
    expect(n).toMatchObject({ total: 1234.5, currency: 'PLN', subjectLabel: 'Car', appliedGroupBy: 'merchant' });
    expect(n).not.toHaveProperty('rows');
    expect(JSON.stringify(n)).not.toContain('Orlen');
  });

  it('clarification: the names to choose from', () => {
    const n = drawChartNarration(
      { actionType: 'draw_chart', success: true, data: { needsClarification: true, names: ['A', 'B'] } },
      true
    );
    expect(n).toMatchObject({ needsClarification: true, names: ['A', 'B'] });
  });

  it('an unknown failure never forwards errorMessage: one fixed generic sentence', () => {
    const n = drawChartNarration(
      { actionType: 'draw_chart', success: false, errorMessage: 'TypeError: cannot read x of undefined' },
      false
    );
    expect(n.chartDrawn).toBe(false);
    expect(JSON.stringify(n)).not.toMatch(/TypeError|undefined/);
    expect(n.reason).toBe(
      drawChartNarration({ actionType: 'draw_chart', success: false, data: { refusal: 'chart_failed' } }, false).reason
    );
  });

  it('invalid_request and chart_failed have their own fixed reasons', () => {
    const r = (refusal: string) =>
      String(
        drawChartNarration({ actionType: 'draw_chart', success: false, errorMessage: refusal, data: { refusal } }, true)
          .reason
      );
    expect(r('invalid_request')).toMatch(/could not be understood/);
    expect(r('chart_failed')).toMatch(/went wrong/);
  });

  it('app: merchantless spend is passed with an instruction to mention it; bots get no figure', () => {
    const withGap = { ...ok, data: { series: { ...SERIES, noMerchantAmount: 87.5 }, attachment: {} } };
    const app = drawChartNarration(withGap, false);
    expect(app.noMerchantAmount).toBe(87.5);
    expect(String(app.instruction)).toMatch(/noMerchantAmount/);
    const bot = drawChartNarration(withGap, true);
    expect(bot).not.toHaveProperty('noMerchantAmount');
    expect(JSON.stringify(bot)).not.toContain('87.5');
    expect(drawChartNarration(ok, false)).not.toHaveProperty('noMerchantAmount');
  });

  it('passes refundsNotNetted to bots and the app, with an instruction to mention it', () => {
    const r = { ...ok, data: { series: { ...SERIES, refundsNotNetted: true }, attachment: {} } };
    for (const bots of [true, false]) {
      const n = drawChartNarration(r, bots);
      expect(n.refundsNotNetted).toBe(true);
      expect(String(n.instruction)).toMatch(/refundsNotNetted/);
    }
    expect(drawChartNarration(ok, false)).not.toHaveProperty('refundsNotNetted');
  });

  it('endDate is narrated clamped to today; the series keeps its own window', () => {
    const year = { ...SERIES, startDate: '2026-01-01', endDate: '2026-12-31' };
    const res = { ...ok, data: { series: year, attachment: {} } };
    expect(drawChartNarration(res, true, '2026-12-01').endDate).toBe('2026-12-01');
    expect(drawChartNarration(res, false, '2026-12-01')).toMatchObject({
      startDate: '2026-01-01',
      endDate: '2026-12-01',
    });
    expect(year.endDate).toBe('2026-12-31');
    // A past window is untouched; a UTC "today" behind the user's start never inverts the range.
    expect(drawChartNarration(ok, true, '2027-03-01').endDate).toBe('2026-11-30');
    expect(drawChartNarration(ok, true, '2026-10-31').endDate).toBe('2026-11-01');
  });

  it('refusal: one reason sentence derived from the code, no figures', () => {
    const n = drawChartNarration(
      { actionType: 'draw_chart', success: false, errorMessage: 'tier_required', data: { refusal: 'tier_required' } },
      true
    );
    expect(n.chartDrawn).toBe(false);
    expect(String(n.reason)).toMatch(/Pro/);
    expect(n).not.toHaveProperty('total');
  });
});

describe('drawChartHistoryNote', () => {
  const withOther: AdhocSeries = {
    ...SERIES,
    rows: [
      { label: 'Orlen', amount: 1000, pct: 81 },
      { label: 'Inne', amount: 234.5, pct: 19 },
    ],
    other: {
      label: 'Inne',
      rows: [
        { label: 'BP', amount: 200 },
        { label: 'Shell', amount: 34.5 },
      ],
      moreCount: 0,
      moreAmount: 0,
    },
  };

  it('lists every slice with its amount, the subject, period and total', () => {
    const note = drawChartHistoryNote({ actionType: 'draw_chart', success: true, data: { series: withOther } })!;
    expect(note).toContain('«Car»');
    expect(note).toContain('2026-11-01..2026-11-30');
    expect(note).toContain('total 1234.50 PLN');
    expect(note).toContain('Orlen 1000.00; Inne 234.50');
  });

  it('says what the "Other" slice holds and that it is not a category', () => {
    const note = drawChartHistoryNote({ actionType: 'draw_chart', success: true, data: { series: withOther } })!;
    expect(note).toContain('«Inne» is the chart\'s catch-all slice');
    expect(note).toContain('NOT a category');
    expect(note).toContain('BP 200.00; Shell 34.50');
    expect(note).not.toContain('more totalling');
  });

  it('names the remainder past the listed rows', () => {
    const s = { ...withOther, other: { ...withOther.other!, moreCount: 12, moreAmount: 40 } };
    const note = drawChartHistoryNote({ actionType: 'draw_chart', success: true, data: { series: s } })!;
    expect(note).toContain('and 12 more totalling 40.00');
  });

  it('no "Other" paragraph without an Other slice', () => {
    const note = drawChartHistoryNote({ actionType: 'draw_chart', success: true, data: { series: SERIES } })!;
    expect(note).not.toContain('catch-all');
  });

  it('nothing for a failure, a clarification or an empty series', () => {
    expect(drawChartHistoryNote({ actionType: 'draw_chart', success: false, data: { refusal: 'no_data' } })).toBeNull();
    expect(
      drawChartHistoryNote({ actionType: 'draw_chart', success: true, data: { needsClarification: true, names: ['A'] } })
    ).toBeNull();
    expect(
      drawChartHistoryNote({ actionType: 'draw_chart', success: true, data: { series: { ...SERIES, rows: [] } } })
    ).toBeNull();
  });
});
