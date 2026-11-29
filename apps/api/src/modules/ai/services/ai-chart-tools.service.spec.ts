import { CHART_TIER } from '../../charts/charts.service';
import { PICKER_PERIODS, PICKER_TYPES } from '../../charts/chart-sender.registry';
import { AiChartToolsService, CHART_PERIODS, CHART_TYPES } from './ai-chart-tools.service';
import { AI_TOOL_DEFINITIONS, AI_WRITE_ACTION_TYPES } from './ai-tool-schemas';

describe('AiChartToolsService.executeShowChart', () => {
  const svc = new AiChartToolsService();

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

describe('show_chart enums stay in step across the AI schema, the validator and the charts module', () => {
  const schema = AI_TOOL_DEFINITIONS.find((t) => t.function.name === 'show_chart')!.function
    .parameters as {
    properties: { type: { enum: string[] }; period: { enum: string[] } };
  };
  const sorted = (a: readonly string[]) => [...a].sort();

  it('chart types', () => {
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
