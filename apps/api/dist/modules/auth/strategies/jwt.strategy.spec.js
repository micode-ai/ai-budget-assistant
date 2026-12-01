"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const jwt_strategy_1 = require("./jwt.strategy");
const configService = { get: jest.fn().mockReturnValue('test-secret') };
const activeUser = {
    id: 'u1',
    email: 'a@b.c',
    name: 'A',
    currencyCode: 'USD',
    defaultAccountId: 'acc-1',
    isActive: true,
};
describe('JwtStrategy.validate', () => {
    it('records activity for the authenticated user', async () => {
        const usersService = { findById: jest.fn().mockResolvedValue(activeUser) };
        const lastActive = { touch: jest.fn().mockResolvedValue(undefined) };
        const strategy = new jwt_strategy_1.JwtStrategy(configService, usersService, lastActive);
        const result = await strategy.validate({ headers: {} }, { sub: 'u1', email: 'a@b.c' });
        expect(lastActive.touch).toHaveBeenCalledWith('u1', null);
        expect(result.id).toBe('u1');
    });
    it('still authenticates when activity tracking rejects', async () => {
        const usersService = { findById: jest.fn().mockResolvedValue(activeUser) };
        const lastActive = { touch: jest.fn().mockRejectedValue(new Error('redis down')) };
        const strategy = new jwt_strategy_1.JwtStrategy(configService, usersService, lastActive);
        await expect(strategy.validate({ headers: {} }, { sub: 'u1', email: 'a@b.c' })).resolves.toMatchObject({ id: 'u1' });
    });
    it('does not record activity for a deactivated or missing user', async () => {
        const usersService = { findById: jest.fn().mockResolvedValue({ ...activeUser, isActive: false }) };
        const lastActive = { touch: jest.fn() };
        const strategy = new jwt_strategy_1.JwtStrategy(configService, usersService, lastActive);
        await expect(strategy.validate({ headers: {} }, { sub: 'u1', email: 'a@b.c' })).rejects.toThrow(common_1.UnauthorizedException);
        expect(lastActive.touch).not.toHaveBeenCalled();
    });
    it('passes the app build from the request headers to the activity stamp (ABA-813)', async () => {
        const usersService = { findById: jest.fn().mockResolvedValue(activeUser) };
        const lastActive = { touch: jest.fn().mockResolvedValue(undefined) };
        const strategy = new jwt_strategy_1.JwtStrategy(configService, usersService, lastActive);
        await strategy.validate({ headers: { 'x-app-version': '1.42.0 (123)', 'x-app-platform': 'android' } }, { sub: 'u1', email: 'a@b.c' });
        expect(lastActive.touch).toHaveBeenCalledWith('u1', { appVersion: '1.42.0 (123)', appPlatform: 'android' });
    });
});
//# sourceMappingURL=jwt.strategy.spec.js.map