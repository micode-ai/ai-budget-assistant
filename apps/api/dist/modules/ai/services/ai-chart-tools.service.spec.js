"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const charts_service_1 = require("../../charts/charts.service");
const chart_sender_registry_1 = require("../../charts/chart-sender.registry");
const ai_chart_tools_service_1 = require("./ai-chart-tools.service");
const ai_tool_schemas_1 = require("./ai-tool-schemas");
describe('AiChartToolsService.executeShowChart', () => {
    const svc = new ai_chart_tools_service_1.AiChartToolsService();
    it('is a read tool (viewers may use it), not a write action', () => {
        expect(ai_tool_schemas_1.AI_WRITE_ACTION_TYPES.includes('show_chart')).toBe(false);
        expect(ai_tool_schemas_1.AI_TOOL_DEFINITIONS.some((t) => t.function.name === 'show_chart')).toBe(true);
    });
    it('returns the validated request as an attachment plus a figure-free summary', async () => {
        const r = await svc.executeShowChart({
            type: 'by_category',
            period: 'last_month',
            junk: 1,
            startDate: '2026-01-01',
        });
        expect(r.success).toBe(true);
        const data = r.data;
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
            expect(r.data.attachment.request).toEqual({ type, period: 'this_month' });
        }
    });
    it('the schema description names both newer charts', () => {
        const d = ai_tool_schemas_1.AI_TOOL_DEFINITIONS.find((t) => t.function.name === 'show_chart').function.description;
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
        expect(r.data.attachment.request).toEqual({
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
const chartTypeParity = true;
describe('show_chart enums stay in step across the AI schema, the validator and the charts module', () => {
    const schema = ai_tool_schemas_1.AI_TOOL_DEFINITIONS.find((t) => t.function.name === 'show_chart').function
        .parameters;
    const sorted = (a) => [...a].sort();
    it('chart types', () => {
        expect(chartTypeParity).toBe(true);
        expect(sorted(schema.properties.type.enum)).toEqual(sorted(ai_chart_tools_service_1.CHART_TYPES));
        expect(sorted(Object.keys(charts_service_1.CHART_TIER))).toEqual(sorted(ai_chart_tools_service_1.CHART_TYPES));
        expect(sorted(chart_sender_registry_1.PICKER_TYPES.map((x) => x.type))).toEqual(sorted(ai_chart_tools_service_1.CHART_TYPES));
    });
    it('chart periods (the picker offers every preset; custom is chat-only)', () => {
        expect(sorted(schema.properties.period.enum)).toEqual(sorted(ai_chart_tools_service_1.CHART_PERIODS));
        expect(sorted([...chart_sender_registry_1.PICKER_PERIODS.map((p) => p.period), 'custom'])).toEqual(sorted(ai_chart_tools_service_1.CHART_PERIODS));
    });
});
//# sourceMappingURL=ai-chart-tools.service.spec.js.map