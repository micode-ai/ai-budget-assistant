"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const all_accounts_controller_1 = require("./all-accounts.controller");
describe('parsePeriod', () => {
    it('accepts a single day', () => {
        expect((0, all_accounts_controller_1.parsePeriod)('2026-11-01', '2026-11-01')).toEqual({ start: '2026-11-01', end: '2026-11-01' });
    });
    it('rejects a reversed range', () => {
        expect(() => (0, all_accounts_controller_1.parsePeriod)('2026-11-02', '2026-11-01')).toThrow(common_1.BadRequestException);
    });
    it('rejects a span over 1096 days', () => {
        expect(() => (0, all_accounts_controller_1.parsePeriod)('2023-01-01', '2026-11-30')).toThrow(common_1.BadRequestException);
    });
    it('rejects an impossible or malformed date', () => {
        expect(() => (0, all_accounts_controller_1.parsePeriod)('2026-13-01', '2026-11-30')).toThrow(common_1.BadRequestException);
        expect(() => (0, all_accounts_controller_1.parsePeriod)('2026-02-30', '2026-03-30')).toThrow(common_1.BadRequestException);
        expect(() => (0, all_accounts_controller_1.parsePeriod)(undefined, '2026-11-30')).toThrow(common_1.BadRequestException);
    });
});
describe('AllAccountsController', () => {
    it('passes the user display currency (default USD) and a capped exclude list', async () => {
        const service = { getAnalytics: jest.fn().mockResolvedValue({}) };
        const c = new all_accounts_controller_1.AllAccountsController(service, {});
        await c.analytics({ user: { id: 'u', currencyCode: '' } }, '2026-11-01', '2026-11-30', 'a, b,,c');
        expect(service.getAnalytics).toHaveBeenCalledWith({ id: 'u', currencyCode: 'USD' }, { start: '2026-11-01', end: '2026-11-30', exclude: ['a', 'b', 'c'], onlyAccountIds: null, groupId: null });
        const many = Array.from({ length: 150 }, (_, i) => `id${i}`).join(',');
        await c.analytics({ user: { id: 'u', currencyCode: 'PLN' } }, '2026-11-01', '2026-11-30', many);
        expect(service.getAnalytics.mock.calls[1][1].exclude).toHaveLength(100);
    });
});
//# sourceMappingURL=all-accounts.controller.spec.js.map