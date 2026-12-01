"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const merchant_rules_controller_1 = require("./merchant-rules.controller");
const merchant_rules_service_1 = require("./merchant-rules.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
describe('MerchantRulesController', () => {
    let controller;
    let svc;
    const req = { accountId: 'acc1' };
    const passThroughGuard = { canActivate: () => true };
    beforeEach(async () => {
        svc = {
            listRules: jest.fn().mockResolvedValue([]),
            deleteRule: jest.fn().mockResolvedValue(undefined),
            previewReapply: jest.fn().mockResolvedValue({
                ruleId: 'rule1',
                merchantNormalized: 'biedronka',
                targetCategoryId: 'cat-target',
                targetCategoryName: 'Groceries',
                totalCount: 0,
                groups: [],
            }),
            reapply: jest.fn().mockResolvedValue({ updated: 0 }),
        };
        const module = await testing_1.Test.createTestingModule({
            controllers: [merchant_rules_controller_1.MerchantRulesController],
            providers: [{ provide: merchant_rules_service_1.MerchantRulesService, useValue: svc }],
        })
            .overrideGuard(jwt_auth_guard_1.JwtAuthGuard)
            .useValue(passThroughGuard)
            .overrideGuard(account_context_middleware_1.AccountContextGuard)
            .useValue(passThroughGuard)
            .compile();
        controller = module.get(merchant_rules_controller_1.MerchantRulesController);
    });
    it('GET /merchant-rules delegates to listRules with the account from the request', async () => {
        const result = await controller.listRules(req);
        expect(svc.listRules).toHaveBeenCalledWith('acc1');
        expect(result).toEqual([]);
    });
    it('DELETE /merchant-rules/:id delegates to deleteRule with the account and rule id', async () => {
        await controller.deleteRule(req, 'rule1');
        expect(svc.deleteRule).toHaveBeenCalledWith('acc1', 'rule1');
    });
    it('GET /merchant-rules/:id/reapply-preview delegates to previewReapply with the account and rule id', async () => {
        const result = await controller.previewReapply(req, 'rule1');
        expect(svc.previewReapply).toHaveBeenCalledWith('acc1', 'rule1');
        expect(result).toEqual({
            ruleId: 'rule1',
            merchantNormalized: 'biedronka',
            targetCategoryId: 'cat-target',
            targetCategoryName: 'Groceries',
            totalCount: 0,
            groups: [],
        });
    });
    it('POST /merchant-rules/:id/reapply delegates to reapply with the account, rule id and selected category ids', async () => {
        const result = await controller.reapply(req, 'rule1', { categoryIds: ['cat-a', 'cat-b'] });
        expect(svc.reapply).toHaveBeenCalledWith('acc1', 'rule1', ['cat-a', 'cat-b']);
        expect(result).toEqual({ updated: 0 });
    });
    it('the reapply route is guarded by ViewerBlockGuard', () => {
        const guards = Reflect.getMetadata('__guards__', merchant_rules_controller_1.MerchantRulesController.prototype.reapply);
        expect(guards).toBeDefined();
        expect(guards.some((g) => (g?.constructor?.name ?? g?.name) === 'ViewerBlockGuard')).toBe(true);
    });
});
//# sourceMappingURL=merchant-rules.controller.spec.js.map