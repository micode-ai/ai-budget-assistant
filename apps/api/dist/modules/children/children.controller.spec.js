"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const children_controller_1 = require("./children.controller");
const account_role_guard_1 = require("../accounts/guards/account-role.guard");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const core_1 = require("@nestjs/core");
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const dto_1 = require("./dto");
const subscription_tier_guard_1 = require("../subscriptions/guards/subscription-tier.guard");
const require_tier_decorator_1 = require("../subscriptions/decorators/require-tier.decorator");
const guardsOf = (target) => Reflect.getMetadata('__guards__', target) ?? [];
const hasViewerBlock = (fn) => guardsOf(fn).some((g) => g instanceof account_role_guard_1.ViewerBlockGuard);
describe('children controllers — guards', () => {
    it('both controllers require JwtAuthGuard then AccountContextGuard', () => {
        expect(guardsOf(children_controller_1.ChildrenController)).toEqual([jwt_auth_guard_1.JwtAuthGuard, account_context_middleware_1.AccountContextGuard]);
        expect(guardsOf(children_controller_1.ExpenseChildrenController)).toEqual([jwt_auth_guard_1.JwtAuthGuard, account_context_middleware_1.AccountContextGuard]);
    });
    it('viewer cannot write', () => {
        expect(hasViewerBlock(children_controller_1.ChildrenController.prototype.create)).toBe(true);
        expect(hasViewerBlock(children_controller_1.ChildrenController.prototype.update)).toBe(true);
        expect(hasViewerBlock(children_controller_1.ExpenseChildrenController.prototype.setExpenseChildren)).toBe(true);
        expect(hasViewerBlock(children_controller_1.ExpenseChildrenController.prototype.setItemChild)).toBe(true);
    });
    it('reads stay open to viewers', () => {
        expect(hasViewerBlock(children_controller_1.ChildrenController.prototype.findAll)).toBe(false);
        expect(hasViewerBlock(children_controller_1.ChildrenController.prototype.suggestions)).toBe(false);
    });
    it('PATCH item child answers 204', () => {
        expect(Reflect.getMetadata('__httpCode__', children_controller_1.ExpenseChildrenController.prototype.setItemChild)).toBe(204);
    });
});
describe('POST /children/:id/statement — gates', () => {
    const handler = children_controller_1.ChildrenController.prototype.statement;
    it('is Pro-gated, tier-guarded and viewer-blocked', () => {
        expect(handler).toBeDefined();
        expect(Reflect.getMetadata(require_tier_decorator_1.REQUIRED_TIER_KEY, handler)).toBe('pro');
        expect(guardsOf(handler)).toContain(subscription_tier_guard_1.SubscriptionTierGuard);
        expect(hasViewerBlock(handler)).toBe(true);
    });
    it('free tier → 403 TIER_REQUIRED', async () => {
        const subscriptions = { getOrCreateSubscription: jest.fn().mockResolvedValue({ tier: 'free' }) };
        const guard = new subscription_tier_guard_1.SubscriptionTierGuard(new core_1.Reflector(), subscriptions);
        const context = {
            getHandler: () => handler,
            switchToHttp: () => ({ getRequest: () => ({ user: { id: 'u1' } }) }),
        };
        const err = await guard.canActivate(context).catch((e) => e);
        expect(err.getStatus()).toBe(403);
        expect(err.getResponse()).toEqual(expect.objectContaining({ code: 'TIER_REQUIRED' }));
    });
    it('pro tier passes the tier guard', async () => {
        const subscriptions = { getOrCreateSubscription: jest.fn().mockResolvedValue({ tier: 'pro' }) };
        const guard = new subscription_tier_guard_1.SubscriptionTierGuard(new core_1.Reflector(), subscriptions);
        const context = {
            getHandler: () => handler,
            switchToHttp: () => ({ getRequest: () => ({ user: { id: 'u1' } }) }),
        };
        await expect(guard.canActivate(context)).resolves.toBe(true);
    });
    it('sends the PDF once through @Res()', async () => {
        const pdf = Buffer.from('%PDF-1.4');
        const statements = { generate: jest.fn().mockResolvedValue(pdf) };
        const controller = new children_controller_1.ChildrenController({}, statements);
        const res = { setHeader: jest.fn(), send: jest.fn() };
        const req = { accountId: 'acc-1', user: { id: 'u1', currencyCode: 'PLN' } };
        await controller.statement(req, 'child-1', { from: '2026-01-01', to: '2026-06-30', locale: 'pl', currencyCode: 'EUR' }, res);
        expect(statements.generate).toHaveBeenCalledWith('acc-1', 'child-1', '2026-01-01', '2026-06-30', 'PLN', 'pl');
        expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'application/pdf');
        expect(res.send).toHaveBeenCalledTimes(1);
        expect(res.send).toHaveBeenCalledWith(pdf);
    });
});
describe('ChildStatementDto', () => {
    const errors = (body) => (0, class_validator_1.validateSync)((0, class_transformer_1.plainToInstance)(dto_1.ChildStatementDto, body)).map((e) => e.property);
    it('accepts a supported currency and rejects anything else', () => {
        expect(errors({ from: '2026-01-01', to: '2026-02-01', currencyCode: 'PLN' })).toEqual([]);
        expect(errors({ from: '2026-01-01', to: '2026-02-01', currencyCode: 'XYZ' })).toEqual(['currencyCode']);
        expect(errors({ from: '2026-01-01', to: '2026-02-01' })).toEqual([]);
    });
});
//# sourceMappingURL=children.controller.spec.js.map