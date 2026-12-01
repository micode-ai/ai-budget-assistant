"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const family_feed_controller_1 = require("./family-feed.controller");
const family_feed_service_1 = require("./family-feed.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
describe('FamilyFeedController', () => {
    let controller;
    let svc;
    const req = { accountId: 'acc1', user: { id: 'u1' } };
    const passThroughGuard = { canActivate: () => true };
    beforeEach(async () => {
        svc = {
            getFeed: jest.fn().mockResolvedValue([]),
            react: jest.fn().mockResolvedValue(undefined),
            removeReaction: jest.fn().mockResolvedValue(undefined),
        };
        const module = await testing_1.Test.createTestingModule({
            controllers: [family_feed_controller_1.FamilyFeedController],
            providers: [{ provide: family_feed_service_1.FamilyFeedService, useValue: svc }],
        })
            .overrideGuard(jwt_auth_guard_1.JwtAuthGuard)
            .useValue(passThroughGuard)
            .overrideGuard(account_context_middleware_1.AccountContextGuard)
            .useValue(passThroughGuard)
            .compile();
        controller = module.get(family_feed_controller_1.FamilyFeedController);
    });
    it('GET /family-feed calls getFeed with accountId and userId', async () => {
        const result = await controller.getFeed(req);
        expect(svc.getFeed).toHaveBeenCalledWith('acc1', 'u1', 100);
        expect(result).toEqual([]);
    });
    it('POST /family-feed/:eventId/react calls react', async () => {
        await controller.react(req, 'ev1', { emoji: '👍' });
        expect(svc.react).toHaveBeenCalledWith('acc1', 'u1', 'ev1', '👍');
    });
    it('DELETE /family-feed/:eventId/react calls removeReaction', async () => {
        await controller.removeReaction(req, 'ev1');
        expect(svc.removeReaction).toHaveBeenCalledWith('acc1', 'u1', 'ev1');
    });
});
//# sourceMappingURL=family-feed.controller.spec.js.map