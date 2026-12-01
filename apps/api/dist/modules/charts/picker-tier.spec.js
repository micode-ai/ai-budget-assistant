"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const picker_tier_1 = require("./picker-tier");
const subs = (impl) => ({ getOrCreateSubscription: impl });
describe('resolvePickerTier', () => {
    it('returns pro', async () => {
        const logger = new common_1.Logger('x');
        await expect((0, picker_tier_1.resolvePickerTier)(subs(jest.fn().mockResolvedValue({ tier: 'pro' })), 'u', logger)).resolves.toBe('pro');
    });
    it('returns business', async () => {
        const logger = new common_1.Logger('x');
        await expect((0, picker_tier_1.resolvePickerTier)(subs(jest.fn().mockResolvedValue({ tier: 'business' })), 'u', logger)).resolves.toBe('business');
    });
    it('maps anything else to free', async () => {
        const logger = new common_1.Logger('x');
        await expect((0, picker_tier_1.resolvePickerTier)(subs(jest.fn().mockResolvedValue({ tier: 'free' })), 'u', logger)).resolves.toBe('free');
    });
    it('rejecting lookup falls back to free and warns', async () => {
        const logger = new common_1.Logger('x');
        const warn = jest.spyOn(logger, 'warn').mockImplementation(() => undefined);
        await expect((0, picker_tier_1.resolvePickerTier)(subs(jest.fn().mockRejectedValue(new Error('db'))), 'u', logger)).resolves.toBe('free');
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('tier lookup failed'));
    });
});
//# sourceMappingURL=picker-tier.spec.js.map