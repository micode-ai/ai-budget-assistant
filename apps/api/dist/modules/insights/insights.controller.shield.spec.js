"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const insights_controller_1 = require("./insights.controller");
describe('InsightsController — inflation-shield route', () => {
    it('passes accountId, userId and display currency to the service', async () => {
        const shield = { getShield: jest.fn().mockResolvedValue({ items: [], baseCurrency: 'PLN' }) };
        const ctrl = new insights_controller_1.InsightsController(undefined, undefined, undefined, undefined, undefined, undefined, shield, undefined, undefined, undefined);
        const req = { accountId: 'a1', user: { id: 'u1', currencyCode: 'PLN' } };
        const res = await ctrl.getInflationShield(req);
        expect(shield.getShield).toHaveBeenCalledWith('a1', 'u1', 'PLN');
        expect(res.baseCurrency).toBe('PLN');
    });
});
//# sourceMappingURL=insights.controller.shield.spec.js.map