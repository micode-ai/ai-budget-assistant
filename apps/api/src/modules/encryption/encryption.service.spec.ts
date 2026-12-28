import { HttpException, HttpStatus, BadRequestException, NotFoundException } from '@nestjs/common';
import { EncryptionService, recoveryRateLimitKey } from './encryption.service';
import * as bcrypt from 'bcrypt';

jest.mock('bcrypt', () => ({
  compare: jest.fn(),
  hash: jest.fn(),
}));

// The recovery rate limit is a brute-force guard on restoring a user's E2EE
// keys, now backed by CacheService.incrementWindow instead of an in-memory
// Map (which reset on every deploy — see tech-debt
// encryption-service-recovery-rate-limit-in-memory-map).
describe('EncryptionService.recover — rate limiting', () => {
  let prisma: any;
  let cache: any;
  let service: EncryptionService;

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
    service = new EncryptionService(prisma, cache);
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);
  });

  it('uses a per-email Redis key with a 15-minute window', async () => {
    cache.incrementWindow.mockResolvedValue(1);

    await service.recover({ email: 'a@x.com', recoveryKey: 'k' });

    expect(cache.incrementWindow).toHaveBeenCalledWith(recoveryRateLimitKey('a@x.com'), 15 * 60 * 1000);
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
      status: HttpStatus.TOO_MANY_REQUESTS,
    });
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('fails closed (denies) when Redis is unreachable — never silently unlimited', async () => {
    cache.incrementWindow.mockRejectedValueOnce(new Error('connection lost'));

    await expect(service.recover({ email: 'a@x.com', recoveryKey: 'k' })).rejects.toBeInstanceOf(HttpException);
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('still validates the recovery key and 404s an unknown user once past the rate limit', async () => {
    cache.incrementWindow.mockResolvedValue(1);
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(service.recover({ email: 'nobody@x.com', recoveryKey: 'k' })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rejects an invalid recovery key with 400', async () => {
    cache.incrementWindow.mockResolvedValue(1);
    (bcrypt.compare as jest.Mock).mockResolvedValue(false);

    await expect(service.recover({ email: 'a@x.com', recoveryKey: 'wrong' })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});

// Inbound e-receipts (ABA-644) cannot serve a tier-2 account.
describe('EncryptionService.enableAccountEncryption — inbound e-receipt hook', () => {
  const dto = (tier: number) => ({ tier, wrappedAccountKey: 'wrapped' }) as any;
  let tx: any;
  let service: EncryptionService;

  beforeEach(() => {
    tx = {
      account: { update: jest.fn().mockResolvedValue({ id: 'acc-1' }) },
      accountEncryptionKey: { upsert: jest.fn().mockResolvedValue({}) },
      inboundMailAddress: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      inboundReceipt: { deleteMany: jest.fn().mockResolvedValue({ count: 2 }) },
      budget: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
      budgetPeriodOverride: {
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };
    const prisma: any = {
      account: { findUnique: jest.fn().mockResolvedValue({ id: 'acc-1' }) },
      $transaction: jest.fn(async (cb: any) => cb(tx)),
    };
    service = new EncryptionService(prisma, { incrementWindow: jest.fn() } as any);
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

  it('drops readable period limits at tier 2 and only their notes at tier 1', async () => {
    await service.enableAccountEncryption('acc-1', 'u1', dto(1));
    expect(tx.budgetPeriodOverride.updateMany).toHaveBeenCalledWith({
      where: { budget: { accountId: 'acc-1' } },
      data: { note: null },
    });
    expect(tx.budgetPeriodOverride.deleteMany).not.toHaveBeenCalled();

    await service.enableAccountEncryption('acc-1', 'u1', dto(2));
    expect(tx.budgetPeriodOverride.deleteMany).toHaveBeenCalledWith({ where: { budget: { accountId: 'acc-1' } } });
  });

  it('leaves e-receipts alone at tier 1', async () => {
    await service.enableAccountEncryption('acc-1', 'user-1', dto(1));

    expect(tx.inboundMailAddress.updateMany).not.toHaveBeenCalled();
    expect(tx.inboundReceipt.deleteMany).not.toHaveBeenCalled();
  });
});

describe('EncryptionService.assertAccountAccess — the account in the path (ABA-807)', () => {
  const make = (member: { role: string } | null) => {
    const prisma: any = { accountMember: { findUnique: jest.fn().mockResolvedValue(member) } };
    return { prisma, service: new EncryptionService(prisma, { incrementWindow: jest.fn() } as any) };
  };

  it('refuses a caller who is not a member of the path account', async () => {
    const { service, prisma } = make(null);
    await expect(service.assertAccountAccess('victim-acc', 'attacker')).rejects.toThrow('Not a member');
    expect(prisma.accountMember.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { accountId_userId: { accountId: 'victim-acc', userId: 'attacker' } } }),
    );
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
