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
    wrappedMasterKeyByRecovery: 'v2:wrapMaster',
    recoveryKeyHash: 'hashed',
    keyVersion: 3,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma = {
      userEncryptionProfile: { findUnique: jest.fn().mockResolvedValue(profile) },
      accountEncryptionKey: { findMany: jest.fn().mockResolvedValue([{ accountId: 'acc-1', wrappedAccountKey: 'w' }]) },
    };
    cache = { incrementWindow: jest.fn() };
    service = new EncryptionService(prisma, cache);
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);
  });

  it('uses a per-user Redis key with a 15-minute window', async () => {
    cache.incrementWindow.mockResolvedValue(1);

    await service.recover('user-1', { recoveryKey: 'k' });

    expect(cache.incrementWindow).toHaveBeenCalledWith(recoveryRateLimitKey('user-1'), 15 * 60 * 1000);
  });

  it('allows exactly 5 attempts within the window', async () => {
    for (let hit = 1; hit <= 5; hit++) {
      cache.incrementWindow.mockResolvedValueOnce(hit);
      await expect(service.recover('user-1', { recoveryKey: 'k' })).resolves.toBeDefined();
    }
  });

  it('rejects the 6th attempt within the window with 429', async () => {
    cache.incrementWindow.mockResolvedValueOnce(6);

    await expect(service.recover('user-1', { recoveryKey: 'k' })).rejects.toMatchObject({
      status: HttpStatus.TOO_MANY_REQUESTS,
    });
    expect(prisma.userEncryptionProfile.findUnique).not.toHaveBeenCalled();
  });

  it('fails closed (denies) when Redis is unreachable — never silently unlimited', async () => {
    cache.incrementWindow.mockRejectedValueOnce(new Error('connection lost'));

    await expect(service.recover('user-1', { recoveryKey: 'k' })).rejects.toBeInstanceOf(HttpException);
    expect(prisma.userEncryptionProfile.findUnique).not.toHaveBeenCalled();
  });

  it('still validates the recovery key and 404s a user without a profile once past the rate limit', async () => {
    cache.incrementWindow.mockResolvedValue(1);
    prisma.userEncryptionProfile.findUnique.mockResolvedValue(null);

    await expect(service.recover('user-1', { recoveryKey: 'k' })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rejects an invalid recovery key with 400', async () => {
    cache.incrementWindow.mockResolvedValue(1);
    (bcrypt.compare as jest.Mock).mockResolvedValue(false);

    await expect(service.recover('user-1', { recoveryKey: 'wrong' })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});

describe('EncryptionService — recovery, reset and grants', () => {
  const make = (over: any = {}) => {
    const tx: any = {
      userEncryptionProfile: { updateMany: jest.fn().mockResolvedValue({ count: 1 }), delete: jest.fn() },
      accountEncryptionKey: {
        findMany: jest.fn().mockResolvedValue([{ accountId: 'acc-1' }]),
        deleteMany: jest.fn(),
        updateMany: jest.fn(),
      },
      account: { updateMany: jest.fn() },
    };
    const old = new Date('2026-01-01');
    const now = new Date('2026-06-01');
    /** `live`: sealed after the holder's profile was made. */
    const key = (userId: string, live = true) => ({
      accountId: 'acc-1',
      userId,
      wrappedAccountKey: 'w',
      updatedAt: live ? now : old,
      user: { encryptionProfile: { createdAt: live ? old : now } },
    });
    const prisma: any = {
      userEncryptionProfile: {
        findUnique: jest.fn().mockResolvedValue({
          recoveryKeyHash: 'h',
          wrappedMasterKeyByRecovery: 'v2:m',
          publicKeyX25519: 'granter-public',
        }),
      },
      account: { findUnique: jest.fn().mockResolvedValue({ id: 'acc-1', encryptionEnabled: true }) },
      accountMember: { findUnique: jest.fn().mockResolvedValue({ role: 'editor' }) },
      accountEncryptionKey: {
        findUnique: jest.fn().mockResolvedValue(null),
        findFirst: jest.fn().mockResolvedValue({ keyVersion: 1 }),
        findMany: jest.fn().mockResolvedValue([key('other')]),
        upsert: jest.fn(),
      },
      $transaction: jest.fn(async (cb: any) => cb(tx)),
      ...over,
    };
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);
    const cache: any = { incrementWindow: jest.fn().mockResolvedValue(1) };
    return { prisma, tx, key, service: new EncryptionService(prisma, cache) };
  };

  it('returns the account keys the old master key sealed', async () => {
    const { service, prisma } = make();
    await expect(service.recover('u1', { recoveryKey: 'k' })).resolves.toMatchObject({
      accountKeys: [expect.objectContaining({ accountId: 'acc-1', wrappedAccountKey: 'w' })],
    });
    expect(prisma.accountEncryptionKey.findMany.mock.calls[0][0].where).toEqual({
      userId: 'u1',
      wrappingMethod: 'master_key',
    });
  });

  it('names a recovery key issued before the whole of it was shown', async () => {
    const { service } = make({
      userEncryptionProfile: {
        findUnique: jest.fn().mockResolvedValue({ recoveryKeyHash: 'h', wrappedMasterKeyByRecovery: 'old' }),
      },
    });
    await expect(service.recover('u1', { recoveryKey: 'k' })).rejects.toMatchObject({
      response: { code: 'RECOVERY_KEY_OUTDATED' },
    });
  });

  it('re-wraps only the caller’s own account keys, with the profile, in one transaction', async () => {
    const { service, tx } = make();
    await service.completeRecovery('u1', {
      recoveryKeyPlaintext: 'k',
      accountKeys: [{ accountId: 'acc-1', wrappedAccountKey: 'new' }],
    } as any);
    expect(tx.userEncryptionProfile.updateMany).toHaveBeenCalled();
    expect(tx.accountEncryptionKey.updateMany).toHaveBeenCalledWith({
      where: { accountId: 'acc-1', userId: 'u1', wrappingMethod: 'master_key' },
      data: { wrappedAccountKey: 'new' },
    });
  });

  it('reset drops the keys nobody can open and frees an account without a holder', async () => {
    const { service, tx } = make();
    await service.resetProfile('u1');
    expect(tx.accountEncryptionKey.deleteMany).toHaveBeenCalledWith({ where: { userId: 'u1' } });
    expect(tx.account.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ['acc-1'] }, encryptionKeys: { none: {} } },
      data: { encryptionEnabled: false, encryptionTier: 0, keyRotationNeeded: false },
    });
  });

  it('a granted key names the public key it can be opened with', async () => {
    const { service, prisma, key } = make();
    prisma.accountEncryptionKey.findMany.mockResolvedValue([key('u1'), key('u2', false)]);
    await service.grantKey('acc-1', 'u1', 'owner', { targetUserId: 'u2', wrappedAccountKey: 'w', wrappingMethod: 'ecdh' });
    expect(prisma.accountEncryptionKey.upsert.mock.calls[0][0].update.wrappedBy).toBe('granter-public');
  });

  it('lets a member who holds the key pass it to the owner only', async () => {
    const { service, prisma, key } = make();
    prisma.accountEncryptionKey.findMany.mockResolvedValue([key('u1')]);
    const dto = { targetUserId: 'u2', wrappedAccountKey: 'w', wrappingMethod: 'ecdh' };
    await expect(service.grantKey('acc-1', 'u1', 'editor', dto)).rejects.toThrow('Only the account owner');
    prisma.accountMember.findUnique.mockResolvedValue({ role: 'owner' });
    await service.grantKey('acc-1', 'u1', 'editor', dto);
    await expect(service.grantKey('acc-1', 'stranger', 'owner', dto)).rejects.toThrow('holds the account key');
    expect(prisma.accountEncryptionKey.upsert).toHaveBeenCalledTimes(1);
  });

  it('a key older than its holder’s profile does not count: nobody can open it', async () => {
    const { service, prisma, key } = make();
    prisma.accountEncryptionKey.findMany.mockResolvedValue([key('u1', false)]);
    await expect(service.getAccountKey('acc-1', 'u1')).rejects.toBeInstanceOf(NotFoundException);
    prisma.accountEncryptionKey.findMany.mockResolvedValue([key('u1')]);
    await expect(service.getAccountKey('acc-1', 'u1')).resolves.toMatchObject({ userId: 'u1' });
  });

  it('does not overwrite a finished profile', async () => {
    const { service } = make();
    await expect(service.setupEncryption('u1', {} as any)).rejects.toThrow('already set up');
  });

  it('refuses a second key for an account other members already encrypt', async () => {
    const { service } = make();
    await expect(service.enableAccountEncryption('acc-1', 'u1', { tier: 1, wrappedAccountKey: 'w' })).rejects.toThrow(
      'already encrypted',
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
      shoppingListItemPhoto: { deleteMany: jest.fn() },
      shoppingListItem: { updateMany: jest.fn() },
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
    // Shopping item photos cannot be encrypted, so none may stay from tier 1 up.
    expect(tx.shoppingListItemPhoto.deleteMany).toHaveBeenCalledWith({ where: { item: { accountId: 'acc-1' } } });
    expect(tx.shoppingListItem.updateMany.mock.calls[0][0].data).toEqual({ photoKey: null, syncVersion: { increment: 1 } });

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
    await expect(make({ role: 'viewer' }).service.assertAccountAccess('acc', 'u')).resolves.toBe('viewer');
    await expect(make({ role: 'owner' }).service.assertAccountAccess('acc', 'u', 'owner')).resolves.toBe('owner');
  });
});
