"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const chart_delivery_service_1 = require("../../charts/chart-delivery.service");
const stats_handler_1 = require("./stats.handler");
const slack_chart_sender_1 = require("../charts/slack-chart.sender");
const chart_sender_registry_1 = require("../../charts/chart-sender.registry");
const i18n_1 = require("../helpers/i18n");
const shared_messages_1 = require("../../../common/bot-i18n/shared-messages");
const png = Buffer.from('png');
const state = {
    userId: 'u1', accountId: 'a1', accountRole: 'viewer', language: 'en',
    slackUserId: 'U1', slackTeamId: 'T1', channel: 'D123',
};
function make(outcome = { ok: true, png, caption: 'cap' }, tier = 'free') {
    const charts = { getChart: jest.fn().mockResolvedValue(outcome) };
    const subs = { getOrCreateSubscription: jest.fn().mockResolvedValue({ tier }) };
    const client = {
        uploadFile: jest.fn().mockResolvedValue(undefined),
        sendButtons: jest.fn().mockResolvedValue('ts1'),
        sendText: jest.fn().mockResolvedValue(undefined),
    };
    const registry = new chart_sender_registry_1.ChartSenderRegistry();
    registry.register(new slack_chart_sender_1.SlackChartSender(registry, client));
    const handler = new stats_handler_1.StatsHandler(new chart_delivery_service_1.ChartDeliveryService(charts, registry, subs), client);
    return { handler, charts, subs, client };
}
describe('Slack StatsHandler', () => {
    it('stats in a DM uploads chart.png with the caption, then sends the two-row picker', async () => {
        const { handler, charts, client } = make();
        const order = [];
        client.uploadFile.mockImplementation(async () => void order.push('upload'));
        client.sendButtons.mockImplementation(async () => (order.push('picker'), 'ts'));
        await handler.handle(state);
        expect(charts.getChart).toHaveBeenCalledWith('u1', 'a1', { type: 'spending_period', period: 'this_month' });
        expect(client.uploadFile).toHaveBeenCalledWith('T1', 'D123', png, 'chart.png', 'cap');
        expect(order).toEqual(['upload', 'picker']);
        const rows = client.sendButtons.mock.calls[0][3];
        expect(rows).toHaveLength(3);
        expect(rows[0]).toHaveLength(5);
        expect(rows[1]).toHaveLength(3);
        expect(rows[2]).toHaveLength(4);
        for (const r of rows)
            expect(r.length).toBeLessThanOrEqual(5);
        expect(rows[0][1].id).toBe('st_2_1');
        expect(rows[0][4].id).toBe('st_8_1');
        expect(rows[1].map((b) => b.id)).toEqual(['sg_0_0_1', 'sg_1_0_1', 'sg_2_0_1']);
        expect(rows[2][3].id).toBe('st_0_3');
    });
    it('button st_0_2 renders spending_period / last_month', async () => {
        const { handler, charts } = make();
        await handler.handleCallback('0_2', state);
        expect(charts.getChart).toHaveBeenCalledWith('u1', 'a1', { type: 'spending_period', period: 'last_month' });
    });
    it('malformed callback is ignored', async () => {
        const { handler, charts, client } = make();
        await handler.handleCallback('9_9', state);
        await handler.handleCallback('zzz', state);
        expect(charts.getChart).not.toHaveBeenCalled();
        expect(client.sendText).not.toHaveBeenCalled();
    });
    it('stats in a channel replies DM-only and uploads nothing', async () => {
        const { handler, charts, client } = make();
        await handler.handle({ ...state, channel: 'C999' });
        expect(charts.getChart).not.toHaveBeenCalled();
        expect(client.uploadFile).not.toHaveBeenCalled();
        expect(client.sendText).toHaveBeenCalledWith('T1', 'C999', (0, i18n_1.t)('statsDmOnly', 'en'));
    });
    it('refusal sends text only', async () => {
        const refusal = { kind: 'tier', required: 'pro' };
        const { handler, client } = make({ ok: false, refusal });
        await handler.handle(state);
        expect(client.sendText).toHaveBeenCalledWith('T1', 'D123', (0, shared_messages_1.refusalMessage)(refusal, 'en'));
        expect(client.uploadFile).not.toHaveBeenCalled();
    });
    it('getChart throw replies chartRenderFailed', async () => {
        const { handler, charts, client } = make();
        charts.getChart.mockRejectedValue(new Error('boom'));
        await handler.handle(state);
        expect(client.sendText).toHaveBeenCalledWith('T1', 'D123', (0, i18n_1.t)('chartRenderFailed', 'en'));
    });
    it('upload failure replies chartRenderFailed and sends no picker', async () => {
        const { handler, client } = make();
        client.uploadFile.mockRejectedValue(new Error('missing_scope'));
        await handler.handle(state);
        expect(client.sendButtons).not.toHaveBeenCalled();
        expect(client.sendText).toHaveBeenCalledWith('T1', 'D123', (0, i18n_1.t)('chartRenderFailed', 'en'));
    });
    it('picker failure after the upload does not send chartRenderFailed', async () => {
        const { handler, client } = make();
        client.sendButtons.mockRejectedValue(new Error('down'));
        await handler.handle(state);
        expect(client.uploadFile).toHaveBeenCalled();
        expect(client.sendText).not.toHaveBeenCalled();
    });
    it('tier lookup failure still sends the chart', async () => {
        const { handler, subs, client } = make();
        subs.getOrCreateSubscription.mockRejectedValue(new Error('db'));
        await handler.handle(state);
        expect(client.uploadFile).toHaveBeenCalled();
        expect(client.sendText).not.toHaveBeenCalled();
    });
    it('old st_ ids still map to the same chart', async () => {
        const { handler, charts } = make();
        await handler.handleCallback('6_3', state);
        expect(charts.getChart).toHaveBeenLastCalledWith('u1', 'a1', { type: 'top_merchants', period: 'last_3_months' });
    });
    it('a group button posts a new picker for that group, keeping chart and period, without drawing', async () => {
        const { handler, charts, client } = make();
        await handler.handleGroupCallback('2_4_1', state);
        expect(charts.getChart).not.toHaveBeenCalled();
        expect(client.uploadFile).not.toHaveBeenCalled();
        const rows = client.sendButtons.mock.calls[0][3];
        expect(rows[0].map((b) => b.id)).toEqual(['st_10_1', 'st_11_1']);
        expect(rows[1].map((b) => b.id)).toEqual(['sg_0_4_1', 'sg_1_4_1', 'sg_2_4_1']);
        expect(rows[2]).toHaveLength(4);
    });
    it('a malformed group payload is ignored; channels are refused', async () => {
        const { handler, client } = make();
        await handler.handleGroupCallback('9_0_0', state);
        await handler.handleGroupCallback('2_4_1', { ...state, channel: 'C9' });
        expect(client.sendButtons).not.toHaveBeenCalled();
    });
});
//# sourceMappingURL=stats.handler.spec.js.map