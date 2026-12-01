"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const encryption_service_1 = require("./encryption.service");
const bcrypt = require("bcrypt");
jest.mock('bcrypt', () => ({
    compare: jest.fn(),
    hash: jest.fn(),
}));
describe('EncryptionService.recover — rate limiting', () => {
    let prisma;
    let cache;
    let service;
    const profile = {
        pbkdf2Salt: 'salt',
        publicKeyX25519: 'pubX',
        publicKeyEd25519: 'pubEd',
        wrappedPrivateKeyX25519: 'wrapX',
        wrappedPrivateKeyEd25519: 'wrapEd',
        wrappedMasterKeyByRecovery: 'wrapMaster',
        recoveryKeyHash: 'hashed',
        keyVersion: 3,
    };
    beforeEach(() => {
        jest.clearAllMocks();
        prisma = {
            user: { findUnique: jest.fn().mockResolvedValue({ id: 'user-1' }) },
            userEncryptionProfile: { findUnique: jest.fn().mockResolvedValue(profile) },
        };
        cache = { incrementWindow: jest.fn() };
        service = new encryption_service_1.EncryptionService(prisma, cache);
        bcrypt.compare.mockResolvedValue(true);
    });
    it('uses a per-email Redis key with a 15-minute window', async () => {
        cache.incrementWindow.mockResolvedValue(1);
        await service.recover({ email: 'a@x.com', recoveryKey: 'k' });
        expect(cache.incrementWindow).toHaveBeenCalledWith((0, encryption_service_1.recoveryRateLimitKey)('a@x.com'), 15 * 60 * 1000);
    });
    it('allows exactly 5 attempts within the window', async () => {
        for (let hit = 1; hit <= 5; hit++) {
            cache.incrementWindow.mockResolvedValueOnce(hit);
            await expect(service.recover({ email: 'a@x.com', recoveryKey: 'k' })).resolves.toBeDefined();
        }
    });
    it('rejects the 6th attempt within the window with 429', async () => {
        cache.incrementWindow.mockResolvedValueOnce(6);
        await expect(service.recover({ email: 'a@x.com', recoveryKey: 'k' })).rejects.toMatchObject({
            status: common_1.HttpStatus.TOO_MANY_REQUESTS,
        });
        expect(prisma.user.findUnique).not.toHaveBeenCalled();
    });
    it('fails closed (denies) when Redis is unreachable — never silently unlimited', async () => {
        cache.incrementWindow.mockRejectedValueOnce(new Error('connection lost'));
        await expect(service.recover({ email: 'a@x.com', recoveryKey: 'k' })).rejects.toBeInstanceOf(common_1.HttpException);
        expect(prisma.user.findUnique).not.toHaveBeenCalled();
    });
    it('still validates the recovery key and 404s an unknown user once past the rate limit', async () => {
        cache.incrementWindow.mockResolvedValue(1);
        prisma.user.findUnique.mockResolvedValue(null);
        await expect(service.recover({ email: 'nobody@x.com', recoveryKey: 'k' })).rejects.toBeInstanceOf(common_1.NotFoundException);
    });
    it('rejects an invalid recovery key with 400', async () => {
        cache.incrementWindow.mockResolvedValue(1);
        bcrypt.compare.mockResolvedValue(false);
        await expect(service.recover({ email: 'a@x.com', recoveryKey: 'wrong' })).rejects.toBeInstanceOf(common_1.BadRequestException);
    });
});
describe('EncryptionService.enableAccountEncryption — inbound e-receipt hook', () => {
    const dto = (tier) => ({ tier, wrappedAccountKey: 'wrapped' });
    let tx;
    let service;
    beforeEach(() => {
        tx = {
            account: { update: jest.fn().mockResolvedValue({ id: 'acc-1' }) },
            accountEncryptionKey: { upsert: jest.fn().mockResolvedValue({}) },
            inboundMailAddress: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
            inboundReceipt: { deleteMany: jest.fn().mockResolvedValue({ count: 2 }) },
        };
        const prisma = {
            account: { findUnique: jest.fn().mockResolvedValue({ id: 'acc-1' }) },
            $transaction: jest.fn(async (cb) => cb(tx)),
        };
        service = new encryption_service_1.EncryptionService(prisma, { incrementWindow: jest.fn() });
    });
    it('disables the addresses targeting the account and purges its non-terminal rows at tier 2', async () => {
        await service.enableAccountEncryption('acc-1', 'user-1', dto(2));
        expect(tx.inboundMailAddress.updateMany).toHaveBeenCalledWith({
            where: { targetAccountId: 'acc-1', disabledAt: null },
            data: { disabledAt: expect.any(Date) },
        });
        expect(tx.inboundReceipt.deleteMany).toHaveBeenCalledWith({
            where: { accountId: 'acc-1', status: { notIn: ['confirmed', 'dismissed'] } },
        });
    });
    it('leaves e-receipts alone at tier 1', async () => {
        await service.enableAccountEncryption('acc-1', 'user-1', dto(1));
        expect(tx.inboundMailAddress.updateMany).not.toHaveBeenCalled();
        expect(tx.inboundReceipt.deleteMany).not.toHaveBeenCalled();
    });
});
describe('EncryptionService.assertAccountAccess — the account in the path (ABA-807)', () => {
    const make = (member) => {
        const prisma = { accountMember: { findUnique: jest.fn().mockResolvedValue(member) } };
        return { prisma, service: new encryption_service_1.EncryptionService(prisma, { incrementWindow: jest.fn() }) };
    };
    it('refuses a caller who is not a member of the path account', async () => {
        const { service, prisma } = make(null);
        await expect(service.assertAccountAccess('victim-acc', 'attacker')).rejects.toThrow('Not a member');
        expect(prisma.accountMember.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { accountId_userId: { accountId: 'victim-acc', userId: 'attacker' } } }));
    });
    it('refuses an editor where the owner role is required', async () => {
        const { service } = make({ role: 'editor' });
        await expect(service.assertAccountAccess('acc', 'u', 'owner')).rejects.toThrow('owner');
    });
    it('lets any member read and the owner write', async () => {
        await expect(make({ role: 'viewer' }).service.assertAccountAccess('acc', 'u')).resolves.toBeUndefined();
        await expect(make({ role: 'owner' }).service.assertAccountAccess('acc', 'u', 'owner')).resolves.toBeUndefined();
    });
});
//# sourceMappingURL=encryption.service.spec.js.map