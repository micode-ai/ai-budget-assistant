"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const chart_delivery_service_1 = require("../../charts/chart-delivery.service");
const stats_handler_1 = require("./stats.handler");
const whatsapp_chart_sender_1 = require("../charts/whatsapp-chart.sender");
const chart_sender_registry_1 = require("../../charts/chart-sender.registry");
const i18n_1 = require("../helpers/i18n");
const shared_messages_1 = require("../../../common/bot-i18n/shared-messages");
const png = Buffer.from('png');
const state = { userId: 'u1', accountId: 'a1', accountRole: 'viewer', language: 'en', waPhoneNumber: '48500' };
function make(outcome = { ok: true, png, caption: 'cap' }, tier = 'free') {
    const charts = { getChart: jest.fn().mockResolvedValue(outcome) };
    const subs = { getOrCreateSubscription: jest.fn().mockResolvedValue({ tier }) };
    const client = {
        uploadMedia: jest.fn().mockResolvedValue('media-1'),
        sendImage: jest.fn().mockResolvedValue('wamid.img'),
        sendList: jest.fn().mockResolvedValue(undefined),
        sendText: jest.fn().mockResolvedValue('wamid.t'),
    };
    const registry = new chart_sender_registry_1.ChartSenderRegistry();
    registry.register(new whatsapp_chart_sender_1.WhatsAppChartSender(registry, client));
    const handler = new stats_handler_1.StatsHandler(new chart_delivery_service_1.ChartDeliveryService(charts, registry, subs), client);
    return { handler, charts, subs, client };
}
describe('WhatsApp StatsHandler', () => {
    it('stats keyword uploads image/png, sends the image, then the two lists', async () => {
        const { handler, charts, client } = make();
        const order = [];
        client.uploadMedia.mockImplementation(async () => (order.push('upload'), 'media-1'));
        client.sendImage.mockImplementation(async () => (order.push('image'), 'w'));
        client.sendList.mockImplementation(async () => void order.push('list'));
        await handler.handle(state);
        expect(charts.getChart).toHaveBeenCalledWith('u1', 'a1', { type: 'spending_period', period: 'this_month' });
        expect(client.uploadMedia).toHaveBeenCalledWith(png, 'image/png', expect.stringMatching(/\.png$/));
        expect(client.sendImage).toHaveBeenCalledWith('48500', 'media-1', 'cap');
        expect(order).toEqual(['upload', 'image', 'list', 'list']);
        const types = client.sendList.mock.calls[0][3];
        const periods = client.sendList.mock.calls[1][3];
        expect(types.map((r) => r.id)).toEqual([
            'st--t--0--1', 'st--t--2--1', 'st--t--6--1', 'st--t--7--1', 'st--t--8--1',
            'sg--1--0--1', 'sg--2--0--1',
        ]);
        expect(types.length).toBeLessThanOrEqual(10);
        for (const r of types)
            expect(Array.from(r.title).length).toBeLessThanOrEqual(24);
        expect(periods).toHaveLength(4);
        expect(periods[3].id).toBe('st--p--0--3');
    });
    it('the two lists carry distinct labels (type vs period), each within the 20-char button limit', async () => {
        const { handler, client } = make();
        await handler.handle(state);
        const [first, second] = client.sendList.mock.calls;
        expect(first[1]).not.toBe(second[1]);
        expect(first[2]).not.toBe(second[2]);
        expect(Array.from(first[2]).length).toBeLessThanOrEqual(20);
        expect(Array.from(second[2]).length).toBeLessThanOrEqual(20);
    });
    it('list reply st--t--2--1 renders by_category / this_month', async () => {
        const { handler, charts } = make();
        await handler.handleCallback('t--2--1', state);
        expect(charts.getChart).toHaveBeenCalledWith('u1', 'a1', { type: 'by_category', period: 'this_month' });
    });
    it('list reply st--p--0--3 renders spending_period / last_3_months', async () => {
        const { handler, charts } = make();
        await handler.handleCallback('p--0--3', state);
        expect(charts.getChart).toHaveBeenCalledWith('u1', 'a1', { type: 'spending_period', period: 'last_3_months' });
    });
    it('malformed callback is ignored', async () => {
        const { handler, charts, client } = make();
        await handler.handleCallback('t--9--9', state);
        await handler.handleCallback('zzz', state);
        expect(charts.getChart).not.toHaveBeenCalled();
        expect(client.sendText).not.toHaveBeenCalled();
    });
    it('refusal sends text only', async () => {
        const refusal = { kind: 'tier', required: 'pro' };
        const { handler, client } = make({ ok: false, refusal });
        await handler.handle(state);
        expect(client.sendText).toHaveBeenCalledWith('48500', (0, shared_messages_1.refusalMessage)(refusal, 'en'));
        expect(client.uploadMedia).not.toHaveBeenCalled();
        expect(client.sendImage).not.toHaveBeenCalled();
    });
    it('getChart throw replies chartRenderFailed', async () => {
        const { handler, charts, client } = make();
        charts.getChart.mockRejectedValue(new Error('boom'));
        await handler.handle(state);
        expect(client.sendText).toHaveBeenCalledWith('48500', (0, i18n_1.t)('chartRenderFailed', 'en'));
    });
    it('upload failure replies chartRenderFailed and sends no image', async () => {
        const { handler, client } = make();
        client.uploadMedia.mockRejectedValue(new Error('upload down'));
        await handler.handle(state);
        expect(client.sendImage).not.toHaveBeenCalled();
        expect(client.sendText).toHaveBeenCalledWith('48500', (0, i18n_1.t)('chartRenderFailed', 'en'));
    });
    it('sendList failure after the image was sent does not send chartRenderFailed', async () => {
        const { handler, client } = make();
        client.sendList.mockRejectedValue(new Error('list down'));
        await handler.handle(state);
        expect(client.sendImage).toHaveBeenCalled();
        expect(client.sendText).not.toHaveBeenCalled();
    });
    it('tier lookup failure still sends the chart', async () => {
        const { handler, subs, client } = make();
        subs.getOrCreateSubscription.mockRejectedValue(new Error('db'));
        await handler.handle(state);
        expect(client.sendImage).toHaveBeenCalled();
        expect(client.sendText).not.toHaveBeenCalled();
    });
    it('old list reply ids still map to the same chart (new types appended)', async () => {
        const { handler, charts } = make();
        await handler.handleCallback('t--6--2', state);
        expect(charts.getChart).toHaveBeenLastCalledWith('u1', 'a1', { type: 'top_merchants', period: 'last_month' });
        await handler.handleCallback('t--11--1', state);
        expect(charts.getChart).toHaveBeenLastCalledWith('u1', 'a1', { type: 'goals_debts', period: 'this_month' });
    });
    it('a group row re-sends the lists for that group keeping chart and period, without drawing', async () => {
        const { handler, charts, client } = make();
        await handler.handleGroupCallback('2--3--1', state);
        expect(charts.getChart).not.toHaveBeenCalled();
        expect(client.sendImage).not.toHaveBeenCalled();
        const types = client.sendList.mock.calls[0][3];
        expect(types.map((r) => r.id)).toEqual(['st--t--10--1', 'st--t--11--1', 'sg--0--3--1', 'sg--1--3--1']);
        expect(types.length).toBeLessThanOrEqual(10);
        expect(client.sendList).toHaveBeenCalledTimes(1);
    });
    it('a malformed group payload is ignored', async () => {
        const { handler, client } = make();
        await handler.handleGroupCallback('9--0--0', state);
        await handler.handleGroupCallback('zzz', state);
        expect(client.sendList).not.toHaveBeenCalled();
    });
});
//# sourceMappingURL=stats.handler.spec.js.map