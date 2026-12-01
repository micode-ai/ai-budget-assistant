"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const accounts_controller_1 = require("./accounts.controller");
const accounts_service_1 = require("./accounts.service");
const account_invitations_service_1 = require("./account-invitations.service");
const account_members_service_1 = require("./account-members.service");
const usage_tracking_service_1 = require("../subscriptions/usage-tracking.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_limit_guard_1 = require("../subscriptions/guards/account-limit.guard");
const accountsService = {
    archiveTrip: jest.fn(),
};
const subscriptionsService = {
    checkMemberLimit: jest.fn(),
};
const passThroughGuard = { canActivate: () => true };
describe('AccountsController', () => {
    let controller;
    beforeEach(async () => {
        const module = await testing_1.Test.createTestingModule({
            controllers: [accounts_controller_1.AccountsController],
            providers: [
                { provide: accounts_service_1.AccountsService, useValue: accountsService },
                { provide: usage_tracking_service_1.UsageTrackingService, useValue: subscriptionsService },
                { provide: account_invitations_service_1.AccountInvitationsService, useValue: {} },
                { provide: account_members_service_1.AccountMembersService, useValue: {} },
            ],
        })
            .overrideGuard(jwt_auth_guard_1.JwtAuthGuard)
            .useValue(passThroughGuard)
            .overrideGuard(account_limit_guard_1.AccountLimitGuard)
            .useValue(passThroughGuard)
            .compile();
        controller = module.get(accounts_controller_1.AccountsController);
        jest.clearAllMocks();
    });
    describe('archiveTrip', () => {
        it('archives the trip when all settle-up transactions are confirmed', async () => {
            accountsService.archiveTrip = jest.fn().mockResolvedValue({ id: 'acc-1', tripStatus: 'archived' });
            const result = await controller.archiveTrip({ user: { id: 'user-1' } }, 'acc-1', {});
            expect(result.tripStatus).toBe('archived');
            expect(accountsService.archiveTrip).toHaveBeenCalledWith('acc-1', 'user-1', undefined);
        });
        it('passes force through to the service', async () => {
            accountsService.archiveTrip = jest.fn().mockResolvedValue({ id: 'acc-1', tripStatus: 'archived' });
            await controller.archiveTrip({ user: { id: 'user-1' } }, 'acc-1', { force: true });
            expect(accountsService.archiveTrip).toHaveBeenCalledWith('acc-1', 'user-1', true);
        });
    });
});
//# sourceMappingURL=accounts.controller.spec.js.map