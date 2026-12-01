"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const charts_service_1 = require("./charts.service");
const PNG = Buffer.from('png-bytes');
const DATA = { kind: 'by_category', title: 'This month', total: 120, rows: [] };
function setup(over = {}) {
    const prisma = {
        user: {
            findUnique: jest
                .fn()
                .mockResolvedValue({ currencyCode: 'EUR', language: 'de', timezone: 'UTC' }),
        },
        account: { findFirst: jest.fn().mockResolvedValue({ encryptionTier: 0 }) },
    };
    const subs = {
        getOrCreateSubscription: jest.fn().mockResolvedValue({ tier: over.tier ?? 'pro' }),
    };
    const cache = {
        get: jest.fn().mockResolvedValue(over.cached ?? null),
        set: jest.fn().mockResolvedValue(undefined),
        incrementWindow: over.incrErr
            ? jest.fn().mockRejectedValue(new Error('redis'))
            : jest.fn().mockResolvedValue(over.hits ?? 1),
    };
    const data = {
        load: jest.fn().mockResolvedValue(over.load ?? { data: DATA, fxApproximate: false }),
    };
    const render = { renderPng: jest.fn().mockResolvedValue(PNG) };
    const svc = new charts_service_1.ChartsService(prisma, subs, cache, data, render);
    return { svc, prisma, subs, cache, data, render };
}
const CAT = { type: 'by_category', period: 'this_month' };
describe('ChartsService.getChart', () => {
    it('free user asking month_vs_month -> tier_required before any cache read', async () => {
        const t = setup({ tier: 'free' });
        const r = await t.svc.getChart('u', 'a', { type: 'month_vs_month', period: 'this_month' });
        expect(r).toEqual({ ok: false, refusal: 'tier_required' });
        expect(t.cache.get).not.toHaveBeenCalled();
    });
    it.each(['income_vs_expense', 'top_merchants'])('free user asking %s -> tier_required before any cache read or data load', async (type) => {
        const t = setup({ tier: 'free' });
        const r = await t.svc.getChart('u', 'a', { type, period: 'this_month' });
        expect(r).toEqual({ ok: false, refusal: 'tier_required' });
        expect(t.cache.get).not.toHaveBeenCalled();
        expect(t.data.load).not.toHaveBeenCalled();
    });
    it('free user asking custom period -> tier_required', async () => {
        const t = setup({ tier: 'free' });
        const r = await t.svc.getChart('u', 'a', {
            type: 'by_category',
            period: 'custom',
            startDate: '2026-01-01',
            endDate: '2026-01-10',
        });
        expect(r).toEqual({ ok: false, refusal: 'tier_required' });
    });
    it('business counts as pro', async () => {
        const t = setup({ tier: 'business' });
        expect((await t.svc.getChart('u', 'a', { type: 'budgets', period: 'this_month' })).ok).toBe(true);
    });
    it('free user may draw free charts', async () => {
        const t = setup({ tier: 'free' });
        expect((await t.svc.getChart('u', 'a', CAT)).ok).toBe(true);
    });
    it('invalid custom periods -> invalid_period', async () => {
        const bad = [
            { startDate: undefined, endDate: '2026-01-10' },
            { startDate: '2026-1-1', endDate: '2026-01-10' },
            { startDate: '2026-02-30', endDate: '2026-03-10' },
            { startDate: '2026-02-10', endDate: '2026-02-01' },
            { startDate: '2023-01-01', endDate: '2026-01-01' },
            { startDate: '2024-01-01', endDate: '2026-01-01' },
        ];
        for (const b of bad) {
            const t = setup();
            const r = await t.svc.getChart('u', 'a', { type: 'spending_period', period: 'custom', ...b });
            expect(r).toEqual({ ok: false, refusal: 'invalid_period' });
        }
    });
    it('free user asking custom with invalid dates gets tier_required, not invalid_period', async () => {
        const t = setup({ tier: 'free' });
        const r = await t.svc.getChart('u', 'a', {
            type: 'by_category',
            period: 'custom',
            startDate: 'bad',
            endDate: undefined,
        });
        expect(r).toEqual({ ok: false, refusal: 'tier_required' });
    });
    it('different timezones on the same account use different cache keys', async () => {
        const a = setup();
        a.prisma.user.findUnique.mockResolvedValue({
            currencyCode: 'EUR',
            language: 'de',
            timezone: 'Europe/Warsaw',
        });
        const b = setup();
        b.prisma.user.findUnique.mockResolvedValue({
            currencyCode: 'EUR',
            language: 'de',
            timezone: 'Pacific/Auckland',
        });
        await a.svc.getChart('u1', 'acc1', CAT);
        await b.svc.getChart('u2', 'acc1', CAT);
        const ka = a.cache.get.mock.calls[0][0];
        const kb = b.cache.get.mock.calls[0][0];
        expect(ka).toBe('chart:acc1:EUR:de:Europe/Warsaw:by_category:this_month');
        expect(ka).not.toBe(kb);
    });
    it('accepts a 731-day custom span', async () => {
        const t = setup();
        const r = await t.svc.getChart('u', 'a', {
            type: 'spending_period',
            period: 'custom',
            startDate: '2024-01-01',
            endDate: '2025-12-31',
        });
        expect(r.ok).toBe(true);
    });
    it('cache hit returns without render or rate-limit increment', async () => {
        const cached = JSON.stringify({ png: PNG.toString('base64'), caption: 'cap' });
        const t = setup({ cached });
        const r = await t.svc.getChart('u', 'a', CAT);
        expect(r).toEqual({ ok: true, png: PNG, caption: 'cap' });
        expect(t.render.renderPng).not.toHaveBeenCalled();
        expect(t.cache.incrementWindow).not.toHaveBeenCalled();
        expect(t.data.load).not.toHaveBeenCalled();
    });
    it('11th uncached render in the window -> rate_limited', async () => {
        const t = setup({ hits: 11 });
        expect(await t.svc.getChart('u', 'a', CAT)).toEqual({ ok: false, refusal: 'rate_limited' });
        expect(t.render.renderPng).not.toHaveBeenCalled();
        const ok = setup({ hits: 10 });
        expect((await ok.svc.getChart('u', 'a', CAT)).ok).toBe(true);
    });
    it('fails closed (rate_limited) when Redis throws on the limiter', async () => {
        const t = setup({ incrErr: true });
        expect(await t.svc.getChart('u', 'a', CAT)).toEqual({ ok: false, refusal: 'rate_limited' });
    });
    it('refusals from ChartDataService pass through and are not cached', async () => {
        const t = setup({ load: { refusal: 'no_data' } });
        expect(await t.svc.getChart('u', 'a', CAT)).toEqual({ ok: false, refusal: 'no_data' });
        expect(t.cache.set).not.toHaveBeenCalled();
    });
    it('cache key includes currency, lang, type, period and custom dates; TTL 600', async () => {
        const t = setup();
        await t.svc.getChart('u', 'acc1', {
            type: 'spending_period',
            period: 'custom',
            startDate: '2026-01-01',
            endDate: '2026-01-10',
        });
        const key = 'chart:acc1:EUR:de:UTC:spending_period:custom:2026-01-01:2026-01-10';
        expect(t.cache.get).toHaveBeenCalledWith(key);
        const [k, value, ttl] = t.cache.set.mock.calls[0];
        expect(k).toBe(key);
        expect(ttl).toBe(600);
        expect(JSON.parse(value).png).toBe(PNG.toString('base64'));
        expect(t.cache.incrementWindow).toHaveBeenCalledWith('chart-rl:u', 600_000);
    });
    it('non-custom key has no dates; account lookup scoped by id', async () => {
        const t = setup();
        await t.svc.getChart('u', 'acc1', CAT);
        expect(t.cache.get).toHaveBeenCalledWith('chart:acc1:EUR:de:UTC:by_category:this_month');
        expect(t.prisma.account.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'acc1' } }));
    });
    it('caption is short and non-empty', async () => {
        const t = setup();
        const r = await t.svc.getChart('u', 'a', CAT);
        expect(r.ok && r.caption.length).toBeGreaterThan(0);
        expect(r.ok && r.caption.length).toBeLessThanOrEqual(200);
    });
    it.each([
        [{ net: 150, sign: '+' }],
        [{ net: -150, sign: '−' }],
    ])('income_vs_expense caption carries the signed net %j', async ({ net, sign }) => {
        const data = {
            kind: 'income_vs_expense',
            months: [{ label: 'x', income: 0, expense: 0, net }],
            net,
        };
        const t = setup({ load: { data, fxApproximate: false } });
        const r = await t.svc.getChart('u', 'a', { type: 'income_vs_expense', period: 'this_month' });
        expect(r.ok && r.caption).toContain(`${sign}150`);
    });
    it('period-ignoring charts share one cache entry whatever period was asked', async () => {
        for (const type of ['month_vs_month', 'safe_to_spend', 'income_vs_expense', 'category_trends', 'upcoming_charges', 'goals_debts']) {
            const t = setup();
            for (const period of ['this_week', 'last_3_months'])
                await t.svc.getChart('u1', 'acc1', { type, period });
            const keys = t.cache.get.mock.calls.map((c) => c[0]);
            expect(keys[0]).toBe(keys[1]);
            expect(keys[0]).toBe(`chart:acc1:EUR:de:UTC:${type}:any`);
        }
    });
    it('spending_calendar maps every non-month period onto this_month in the key', async () => {
        const t = setup();
        for (const period of ['this_week', 'this_month', 'last_3_months', 'last_month']) {
            await t.svc.getChart('u1', 'acc1', { type: 'spending_calendar', period });
        }
        const keys = t.cache.get.mock.calls.map((c) => c[0].split(':').slice(-1)[0]);
        expect(keys).toEqual(['this_month', 'this_month', 'this_month', 'last_month']);
    });
});
//# sourceMappingURL=charts.service.spec.js.map