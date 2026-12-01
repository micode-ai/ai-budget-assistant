"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const account_transfer_service_1 = require("./account-transfer.service");
const EXISTING = {
    id: 't1',
    clientId: 'c1',
    userId: 'u1',
    fromAccountId: 'personal',
    fromCurrency: 'PLN',
    fromAmount: 2000,
    toAccountId: 'savings',
    toCurrency: 'PLN',
    toAmount: 2000,
    exchangeRate: 1,
    date: new Date('2026-05-01'),
    notes: undefined,
    countAsIncome: false,
    linkedIncomeId: null,
};
function makeService(options = {}) {
    const roles = options.roles ?? {
        personal: 'owner',
        savings: 'owner',
        vacation: 'owner',
    };
    const tx = {
        income: { create: jest.fn().mockResolvedValue({ id: 'inc1' }), update: jest.fn() },
        accountTransfer: { create: jest.fn(), update: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
        accountMember: {
            findUnique: jest.fn(({ where }) => {
                const role = roles[where.accountId_userId.accountId];
                return Promise.resolve(role ? { role } : null);
            }),
        },
        accountTransfer: {
            findFirst: jest.fn(({ where }) => {
                if (options.transfer !== undefined)
                    return Promise.resolve(options.transfer);
                const row = options.existing ?? EXISTING;
                const matches = (cond) => Object.entries(cond).every(([k, v]) => row[k] === v);
                const and = (where.AND ?? []);
                const ok = !where.isDeleted && and.every((clause) => clause.OR.some(matches));
                return Promise.resolve(ok ? row : null);
            }),
            findMany: jest.fn().mockResolvedValue([]),
            findUnique: jest.fn().mockResolvedValue(options.byClientId ?? null),
            create: jest.fn(),
        },
        $transaction: jest.fn((cb) => cb(tx)),
    };
    return { service: new account_transfer_service_1.AccountTransferService(prisma), prisma, tx };
}
describe('AccountTransferService.update — changing accounts', () => {
    it('404s when the transfer is not visible to the requesting account', async () => {
        const { service } = makeService({ transfer: null });
        await expect(service.update('personal', 'u1', 't1', {})).rejects.toThrow(common_1.NotFoundException);
    });
    it('re-homes the source account and persists it', async () => {
        const { service, tx } = makeService();
        await service.update('personal', 'u1', 't1', {
            fromAccountId: 'vacation',
            fromCurrency: 'PLN',
            toAccountId: 'personal',
            toCurrency: 'PLN',
        });
        expect(tx.accountTransfer.update).toHaveBeenCalledWith(expect.objectContaining({
            data: expect.objectContaining({ fromAccountId: 'vacation', toAccountId: 'personal' }),
        }));
    });
    it('re-homes the receiving side even when that drops the requesting account', async () => {
        const { service, tx } = makeService({
            transfer: { ...EXISTING, countAsIncome: true, linkedIncomeId: 'inc1' },
        });
        await service.update('savings', 'u1', 't1', {
            toAccountId: 'vacation',
            toCurrency: 'PLN',
        });
        expect(tx.accountTransfer.update).toHaveBeenCalledWith(expect.objectContaining({
            data: expect.objectContaining({ toAccountId: 'vacation' }),
        }));
        expect(tx.income.update).toHaveBeenCalledWith(expect.objectContaining({
            where: { id: 'inc1' },
            data: expect.objectContaining({ accountId: 'vacation' }),
        }));
    });
    it('still requires membership of both accounts after dropping the requesting one', async () => {
        const { service } = makeService({ roles: { personal: 'owner', savings: 'owner' } });
        await expect(service.update('savings', 'u1', 't1', { toAccountId: 'stranger' })).rejects.toThrow(common_1.ForbiddenException);
    });
    it('resolves the transfer by clientId when the client never learned the server id', async () => {
        const { service, tx } = makeService();
        await service.update('personal', 'u1', 'c1', { fromAmount: 2500 });
        expect(tx.accountTransfer.update).toHaveBeenCalledWith(expect.objectContaining({
            where: { id: 't1' },
            data: expect.objectContaining({ fromAmount: 2500 }),
        }));
    });
    it('404s when the requesting account is party to neither side', async () => {
        const { service } = makeService();
        await expect(service.update('vacation', 'u1', 't1', {})).rejects.toThrow(common_1.NotFoundException);
    });
    it('rejects collapsing both sides onto the same account', async () => {
        const { service } = makeService();
        await expect(service.update('personal', 'u1', 't1', { toAccountId: 'personal' })).rejects.toThrow(common_1.BadRequestException);
    });
    it('rejects a source account the user does not belong to', async () => {
        const { service } = makeService({ roles: { personal: 'owner', savings: 'owner' } });
        await expect(service.update('personal', 'u1', 't1', { fromAccountId: 'stranger', toAccountId: 'personal' })).rejects.toThrow(common_1.ForbiddenException);
    });
    it('rejects paying from an account where the user is only a viewer', async () => {
        const { service } = makeService({
            roles: { personal: 'owner', savings: 'owner', vacation: 'viewer' },
        });
        await expect(service.update('personal', 'u1', 't1', { fromAccountId: 'vacation', toAccountId: 'personal' })).rejects.toThrow(common_1.ForbiddenException);
    });
    it('checks membership even when the accounts are unchanged', async () => {
        const { service, prisma } = makeService();
        await service.update('personal', 'u1', 't1', { fromAmount: 2500 });
        expect(prisma.accountMember.findUnique).toHaveBeenCalledTimes(2);
    });
    it('moves the linked income to the new receiving account', async () => {
        const { service, tx } = makeService({
            transfer: { ...EXISTING, countAsIncome: true, linkedIncomeId: 'inc1' },
        });
        await service.update('personal', 'u1', 't1', {
            toAccountId: 'vacation',
            toCurrency: 'EUR',
            toAmount: 460,
        });
        expect(tx.income.update).toHaveBeenCalledWith(expect.objectContaining({
            where: { id: 'inc1' },
            data: expect.objectContaining({ accountId: 'vacation', currencyCode: 'EUR', amount: 460 }),
        }));
    });
    it('creates a newly enabled linked income on the new receiving account', async () => {
        const { service, tx } = makeService();
        await service.update('personal', 'u1', 't1', {
            countAsIncome: true,
            toAccountId: 'vacation',
            toCurrency: 'EUR',
            toAmount: 460,
        });
        expect(tx.income.create).toHaveBeenCalledWith(expect.objectContaining({
            data: expect.objectContaining({ accountId: 'vacation', currencyCode: 'EUR' }),
        }));
    });
});
describe('AccountTransferService — shared accounts', () => {
    it('lists every transfer touching the account, whoever created it', async () => {
        const { service, prisma } = makeService();
        await service.findAll('savings', 'someone-else');
        const where = prisma.accountTransfer.findMany.mock.calls[0][0].where;
        expect(where).not.toHaveProperty('userId');
        expect(where.OR).toEqual([{ fromAccountId: 'savings' }, { toAccountId: 'savings' }]);
    });
    it('lets another member of both accounts fix a transfer they did not create', async () => {
        const { service, tx } = makeService();
        await service.update('savings', 'u2', 't1', { fromAmount: 2500 });
        expect(tx.accountTransfer.update).toHaveBeenCalled();
    });
    it('refuses an edit from someone who could not have created the transfer', async () => {
        const { service } = makeService({ roles: { personal: 'owner' } });
        await expect(service.update('personal', 'u2', 't1', { fromAmount: 2500 })).rejects.toThrow(common_1.ForbiddenException);
    });
    it('refuses a delete from someone who could not have created the transfer', async () => {
        const { service } = makeService({ roles: { savings: 'owner' } });
        await expect(service.remove('savings', 'u2', 't1')).rejects.toThrow(common_1.ForbiddenException);
    });
    it('refuses an edit by a viewer on the paying side', async () => {
        const { service } = makeService({
            roles: { personal: 'viewer', savings: 'owner', vacation: 'owner' },
        });
        await expect(service.update('savings', 'u2', 't1', { fromAmount: 2500 })).rejects.toThrow(common_1.ForbiddenException);
    });
});
describe('AccountTransferService.create', () => {
    const dto = {
        localId: '11111111-1111-1111-1111-111111111111',
        fromAccountId: 'personal',
        fromCurrency: 'PLN',
        fromAmount: 100,
        toAccountId: 'savings',
        toCurrency: 'PLN',
        toAmount: 100,
        exchangeRate: 1,
        date: '2026-05-01',
    };
    it('rejects a transfer the requesting account is not party to', async () => {
        const { service } = makeService();
        await expect(service.create('vacation', 'u1', dto)).rejects.toThrow(common_1.ForbiddenException);
    });
    it('rejects a viewer on the paying side', async () => {
        const { service } = makeService({ roles: { personal: 'viewer', savings: 'owner' } });
        await expect(service.create('personal', 'u1', dto)).rejects.toThrow(common_1.ForbiddenException);
    });
    it('rejects when the user is not a member of the receiving account', async () => {
        const { service } = makeService({ roles: { personal: 'owner' } });
        await expect(service.create('personal', 'u1', dto)).rejects.toThrow(common_1.ForbiddenException);
    });
    it('returns the existing row instead of duplicating a retried create', async () => {
        const { service, prisma } = makeService({ byClientId: { id: 'already-there' } });
        const result = await service.create('personal', 'u1', dto);
        expect(result).toEqual({ id: 'already-there' });
        expect(prisma.$transaction).not.toHaveBeenCalled();
    });
});
//# sourceMappingURL=account-transfer.service.spec.js.map