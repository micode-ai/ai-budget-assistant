"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const accounts_service_1 = require("./accounts.service");
const account_members_service_1 = require("./account-members.service");
const prisma_service_1 = require("../../database/prisma.service");
const mail_service_1 = require("../mail/mail.service");
const notifications_service_1 = require("../notifications/notifications.service");
const mockPrisma = {
    account: { findUnique: jest.fn() },
    accountMember: { create: jest.fn(), updateMany: jest.fn(), findUnique: jest.fn() },
    accountInvitation: { create: jest.fn(), findUnique: jest.fn(), findMany: jest.fn(), update: jest.fn() },
    user: { findUnique: jest.fn(), findMany: jest.fn() },
    $transaction: jest.fn((fn) => fn(mockPrisma)),
};
const mockMailService = { sendInvitationEmail: jest.fn().mockResolvedValue(undefined) };
const mockNotificationsService = { sendToUser: jest.fn().mockResolvedValue(true) };
const mockAccountsService = { validateAccess: jest.fn().mockResolvedValue({ id: 'member-x', role: 'owner' }) };
describe('AccountMembersService', () => {
    let service;
    const userId = 'user-1';
    beforeEach(async () => {
        const module = await testing_1.Test.createTestingModule({
            providers: [
                account_members_service_1.AccountMembersService,
                { provide: prisma_service_1.PrismaService, useValue: mockPrisma },
                { provide: accounts_service_1.AccountsService, useValue: mockAccountsService },
                { provide: mail_service_1.MailService, useValue: mockMailService },
                { provide: notifications_service_1.NotificationsService, useValue: mockNotificationsService },
            ],
        }).compile();
        service = module.get(account_members_service_1.AccountMembersService);
        jest.clearAllMocks();
        mockAccountsService.validateAccess.mockResolvedValue({ id: 'member-x', role: 'owner' });
    });
    describe('updatePaymentInfo', () => {
        it("sets paymentMethod and paymentHandle on the caller's own membership", async () => {
            mockPrisma.accountMember.updateMany.mockResolvedValue({ count: 1 });
            await service.updatePaymentInfo('acc-1', 'user-1', {
                paymentMethod: 'revolut',
                paymentHandle: 'jdoe',
            });
            expect(mockPrisma.accountMember.updateMany).toHaveBeenCalledWith({
                where: { accountId: 'acc-1', userId: 'user-1' },
                data: { paymentMethod: 'revolut', paymentHandle: 'jdoe' },
            });
        });
    });
});
//# sourceMappingURL=account-members.service.spec.js.map