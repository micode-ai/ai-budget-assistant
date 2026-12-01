"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const account_context_middleware_1 = require("./account-context.middleware");
const ctxFor = (req) => ({ switchToHttp: () => ({ getRequest: () => req }) });
describe('AccountContextGuard', () => {
    const makeGuard = (membership) => {
        const prisma = { accountMember: { findUnique: jest.fn().mockResolvedValue(membership) } };
        return { guard: new account_context_middleware_1.AccountContextGuard(prisma), prisma };
    };
    it('puts the account anchor on the request', async () => {
        const { guard } = makeGuard({ role: 'owner', account: { monthAnchorDay: 10 } });
        const req = { user: { id: 'u1' }, headers: { 'x-account-id': 'a1' } };
        await guard.canActivate(ctxFor(req));
        expect(req.accountId).toBe('a1');
        expect(req.accountRole).toBe('owner');
        expect(req.monthAnchorDay).toBe(10);
    });
    it('exposes null when the account uses the calendar month', async () => {
        const { guard } = makeGuard({ role: 'editor', account: { monthAnchorDay: null } });
        const req = { user: { id: 'u1' }, headers: { 'x-account-id': 'a1' } };
        await guard.canActivate(ctxFor(req));
        expect(req.monthAnchorDay).toBeNull();
    });
    it('still rejects non-members', async () => {
        const { guard } = makeGuard(null);
        const req = { user: { id: 'u1' }, headers: { 'x-account-id': 'a1' } };
        await expect(guard.canActivate(ctxFor(req))).rejects.toThrow(common_1.ForbiddenException);
    });
});
//# sourceMappingURL=account-context.middleware.spec.js.map