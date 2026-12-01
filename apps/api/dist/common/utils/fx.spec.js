"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const fx_1 = require("./fx");
describe('getRatesSafe', () => {
    it('returns the provider rates for the requested base', async () => {
        const provider = {
            getRates: jest.fn().mockResolvedValue({ rates: { PLN: 4, EUR: 0.9 } }),
        };
        const rates = await (0, fx_1.getRatesSafe)(provider, 'USD');
        expect(rates).toEqual({ PLN: 4, EUR: 0.9 });
        expect(provider.getRates).toHaveBeenCalledWith('USD');
    });
    it('returns null when the provider throws (rate outage never fails the caller)', async () => {
        const provider = {
            getRates: jest.fn().mockRejectedValue(new Error('provider down')),
        };
        await expect((0, fx_1.getRatesSafe)(provider, 'USD')).resolves.toBeNull();
    });
    it('returns null when the provider resolves with no rates', async () => {
        const provider = {
            getRates: jest.fn().mockResolvedValue({ rates: undefined }),
        };
        await expect((0, fx_1.getRatesSafe)(provider, 'USD')).resolves.toBeNull();
    });
});
describe('convertAmount', () => {
    const rates = { PLN: 4, EUR: 0.9 };
    it('returns the amount unchanged when from equals base, even with no rates', () => {
        expect((0, fx_1.convertAmount)(100, 'USD', 'USD', null)).toBe(100);
    });
    it('converts using the 1 base = rates[from] from convention', () => {
        expect((0, fx_1.convertAmount)(40, 'PLN', 'USD', rates)).toBe(10);
    });
    it('rounds to 2 decimal places', () => {
        expect((0, fx_1.convertAmount)(10, 'EUR', 'USD', rates)).toBe(11.11);
    });
    it('returns null when rates are unavailable and currencies differ', () => {
        expect((0, fx_1.convertAmount)(40, 'PLN', 'USD', null)).toBeNull();
    });
    it('returns null when the rate for `from` is missing', () => {
        expect((0, fx_1.convertAmount)(40, 'GBP', 'USD', rates)).toBeNull();
    });
    it('returns null for a zero or negative rate rather than dividing by it', () => {
        expect((0, fx_1.convertAmount)(40, 'PLN', 'USD', { PLN: 0 })).toBeNull();
        expect((0, fx_1.convertAmount)(40, 'PLN', 'USD', { PLN: -4 })).toBeNull();
    });
});
//# sourceMappingURL=fx.spec.js.map