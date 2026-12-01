"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const account_groups_controller_1 = require("./account-groups.controller");
const account_groups_dto_1 = require("./dto/account-groups.dto");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const subscription_tier_guard_1 = require("../subscriptions/guards/subscription-tier.guard");
const require_tier_decorator_1 = require("../subscriptions/decorators/require-tier.decorator");
const guardsOf = (t) => Reflect.getMetadata('__guards__', t) ?? [];
describe('AccountGroupsController', () => {
    it('is user-scoped: JwtAuthGuard, never AccountContextGuard', () => {
        expect(guardsOf(account_groups_controller_1.AccountGroupsController)).toContain(jwt_auth_guard_1.JwtAuthGuard);
        expect(guardsOf(account_groups_controller_1.AccountGroupsController)).not.toContain(account_context_middleware_1.AccountContextGuard);
    });
    it('every handler is Pro-gated with SubscriptionTierGuard', () => {
        const proto = account_groups_controller_1.AccountGroupsController.prototype;
        for (const name of ['list', 'create', 'update', 'remove', 'analytics']) {
            expect(Reflect.getMetadata(require_tier_decorator_1.REQUIRED_TIER_KEY, proto[name])).toBe('pro');
            expect(guardsOf(proto[name])).toContain(subscription_tier_guard_1.SubscriptionTierGuard);
        }
    });
    it('analytics scopes to the resolved group accounts', async () => {
        const groups = { resolveAccountIds: jest.fn().mockResolvedValue(['a1']) };
        const all = { getAnalytics: jest.fn().mockResolvedValue({ ok: 1 }) };
        const c = new account_groups_controller_1.AccountGroupsController(groups, all);
        await c.analytics({ user: { id: 'u', currencyCode: '' } }, 'g1', '2026-11-01', '2026-11-30');
        expect(groups.resolveAccountIds).toHaveBeenCalledWith('u', 'g1');
        expect(all.getAnalytics).toHaveBeenCalledWith({ id: 'u', currencyCode: 'USD' }, { start: '2026-11-01', end: '2026-11-30', exclude: [], onlyAccountIds: ['a1'], groupId: 'g1' });
    });
});
describe('UpsertAccountGroupBody', () => {
    const errs = (o) => (0, class_validator_1.validateSync)((0, class_transformer_1.plainToInstance)(account_groups_dto_1.UpsertAccountGroupBody, o));
    const id = '11111111-1111-4111-8111-111111111111';
    it('accepts a valid body', () => expect(errs({ name: 'A', accountIds: [id] })).toHaveLength(0));
    it('rejects empty name, empty list, bad uuid, 101 ids, long name', () => {
        expect(errs({ name: '', accountIds: [id] }).length).toBeGreaterThan(0);
        expect(errs({ name: 'A', accountIds: [] }).length).toBeGreaterThan(0);
        expect(errs({ name: 'A', accountIds: ['x'] }).length).toBeGreaterThan(0);
        expect(errs({ name: 'A', accountIds: Array(101).fill(id) }).length).toBeGreaterThan(0);
        expect(errs({ name: 'x'.repeat(101), accountIds: [id] }).length).toBeGreaterThan(0);
    });
});
//# sourceMappingURL=account-groups.controller.spec.js.map