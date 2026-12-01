"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const chart_delivery_service_1 = require("./chart-delivery.service");
function setup(outcome, opts = {}) {
    const sender = {
        channel: 'telegram',
        sendChart: jest.fn().mockResolvedValue(undefined),
        sendText: jest.fn().mockResolvedValue(undefined),
    };
    const registry = { get: jest.fn().mockReturnValue(sender) };
    const charts = {
        getChart: opts.throws
            ? jest.fn().mockRejectedValue(new Error('boom'))
            : jest.fn().mockResolvedValue(outcome),
    };
    const subs = { getOrCreateSubscription: jest.fn().mockResolvedValue({ tier: 'free' }) };
    const svc = new chart_delivery_service_1.ChartDeliveryService(charts, registry, subs);
    return { svc, sender, charts };
}
const req = { type: 'by_category', period: 'this_month' };
describe('ChartDeliveryService.deliver', () => {
    it('renders and sends the chart with picker buttons', async () => {
        const png = Buffer.from('x');
        const { svc, sender, charts } = setup({ ok: true, png, caption: 'cap' });
        await svc.deliver('telegram', '42', 'u1', 'a1', req, 'en');
        expect(charts.getChart).toHaveBeenCalledWith('u1', 'a1', req);
        expect(sender.sendChart).toHaveBeenCalledTimes(1);
        const args = sender.sendChart.mock.calls[0];
        expect(args.slice(0, 3)).toEqual(['42', png, 'cap']);
        expect(args[3]).toHaveLength(3);
        expect(sender.sendText).not.toHaveBeenCalled();
    });
    it('sends the refusal text instead of an image', async () => {
        const { svc, sender } = setup({ ok: false, refusal: 'tier_required' });
        await svc.deliver('telegram', '42', 'u1', 'a1', req, 'en');
        expect(sender.sendChart).not.toHaveBeenCalled();
        expect(sender.sendText).toHaveBeenCalledTimes(1);
    });
    it('a throw becomes the chartRenderFailed text, never propagates', async () => {
        const { svc, sender } = setup(null, { throws: true });
        await expect(svc.deliver('telegram', '42', 'u1', 'a1', req, 'en')).resolves.toBeUndefined();
        expect(sender.sendText).toHaveBeenCalledTimes(1);
        expect(sender.sendChart).not.toHaveBeenCalled();
    });
});
//# sourceMappingURL=chart-delivery.service.spec.js.map