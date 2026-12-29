import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import {
  SetupEncryptionDto,
  EnableAccountEncryptionDto,
  GrantKeyDto,
  RotateAccountKeyDto,
  SetupRecoveryDto,
  RecoverEncryptionDto,
  CompleteRecoveryDto,
} from './dto';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const RECOVERY_RATE_LIMIT_MAX_ATTEMPTS = 5;
const RECOVERY_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

export const recoveryRateLimitKey = (userId: string) => `enc:recovery:${userId}`;

/**
 * Marks a master key wrapped by a key derived from the whole displayed recovery key. Without it
 * the wrapping key had 32 bytes and the user was shown 16 of them, so nobody can unwrap it.
 */
const USABLE_RECOVERY_PREFIX = 'v2:';

@Injectable()
export class EncryptionService {
  private readonly logger = new Logger(EncryptionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
  ) {}

  /**
   * The caller's membership of the account named in the URL (ABA-807). The
   * encryption routes act on `:accountId`, not on the `X-Account-Id` header the
   * account guards check — so without this, an owner of ANY account could
   * enable encryption on, rotate the keys of, or list the members of another
   * account by putting its id in the path. A non-member and a missing account
   * read the same (403), so the check does not confirm an account exists.
   */
  async assertAccountAccess(accountId: string, userId: string, requiredRole?: 'owner'): Promise<string> {
    const member = await this.prisma.accountMember.findUnique({
      where: { accountId_userId: { accountId, userId } },
      select: { role: true },
    });
    if (!member) throw new ForbiddenException('Not a member of this account');
    if (requiredRole === 'owner' && member.role !== 'owner') {
      throw new ForbiddenException('Only the account owner can do this');
    }
    return member.role;
  }

  private async checkRecoveryRateLimit(userId: string): Promise<void> {
    const tooManyAttempts = () =>
      new HttpException('Too many recovery attempts. Please try again later.', HttpStatus.TOO_MANY_REQUESTS);

    let totalHits: number;
    try {
      totalHits = await this.cache.incrementWindow(recoveryRateLimitKey(userId), RECOVERY_RATE_LIMIT_WINDOW_MS);
    } catch (err) {
      // Redis is unreachable — fail closed. This is a brute-force guard on
      // recovering a user's E2EE keys, not a best-effort cache: letting the
      // attempt through on a Redis outage is exactly the failure mode this
      // fix exists to close.
      this.logger.error(`recovery rate limit check failed for user ${userId}: ${(err as Error).message}`);
      throw tooManyAttempts();
    }

    if (totalHits > RECOVERY_RATE_LIMIT_MAX_ATTEMPTS) {
      throw tooManyAttempts();
    }
  }

  /**
   * The account's keys that can still be opened. A reset deletes the profile, so a key older than
   * its holder's profile was sealed for one that is gone (resets before ABA-1094 left such rows).
   */
  private async liveKeys(accountId: string) {
    const keys = await this.prisma.accountEncryptionKey.findMany({
      where: { accountId },
      include: { user: { select: { encryptionProfile: { select: { createdAt: true } } } } },
    });
    return keys
      .filter((k) => k.user.encryptionProfile && k.updatedAt >= k.user.encryptionProfile.createdAt)
      .map(({ user: _user, ...key }) => key);
  }

  async setupEncryption(userId: string, dto: SetupEncryptionDto) {
    // Overwriting a finished profile would destroy the master key that seals the account keys.
    const existing = await this.prisma.userEncryptionProfile.findUnique({
      where: { userId },
      select: { recoveryKeyHash: true },
    });
    if (existing?.recoveryKeyHash) {
      throw new ConflictException('Encryption is already set up. Unlock it with your passphrase.');
    }

    return this.prisma.userEncryptionProfile.upsert({
      where: { userId },
      create: {
        userId,
        pbkdf2Salt: dto.pbkdf2Salt,
        publicKeyX25519: dto.publicKeyX25519,
        publicKeyEd25519: dto.publicKeyEd25519,
        wrappedPrivateKeyX25519: dto.wrappedPrivateKeyX25519,
        wrappedPrivateKeyEd25519: dto.wrappedPrivateKeyEd25519,
      },
      update: {
        pbkdf2Salt: dto.pbkdf2Salt,
        publicKeyX25519: dto.publicKeyX25519,
        publicKeyEd25519: dto.publicKeyEd25519,
        wrappedPrivateKeyX25519: dto.wrappedPrivateKeyX25519,
        wrappedPrivateKeyEd25519: dto.wrappedPrivateKeyEd25519,
        keyVersion: { increment: 1 },
      },
    });
  }

  async getProfile(userId: string) {
    const profile = await this.prisma.userEncryptionProfile.findUnique({
      where: { userId },
    });

    if (!profile) {
      throw new NotFoundException('Encryption profile not found');
    }

    return {
      id: profile.id,
      pbkdf2Salt: profile.pbkdf2Salt,
      publicKeyX25519: profile.publicKeyX25519,
      publicKeyEd25519: profile.publicKeyEd25519,
      wrappedPrivateKeyX25519: profile.wrappedPrivateKeyX25519,
      wrappedPrivateKeyEd25519: profile.wrappedPrivateKeyEd25519,
      keyVersion: profile.keyVersion,
      recoveryConfigured: !!profile.recoveryKeyHash,
      recoveryKeyUsable: !!profile.wrappedMasterKeyByRecovery?.startsWith(USABLE_RECOVERY_PREFIX),
    };
  }

  async enableAccountEncryption(
    accountId: string,
    userId: string,
    dto: EnableAccountEncryptionDto,
  ) {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
    });

    if (!account) {
      throw new NotFoundException('Account not found');
    }

    // Replacing one's own key would leave every sealed row unreadable.
    if (account.encryptionEnabled && (await this.liveKeys(accountId)).length > 0) {
      throw new ConflictException('This account is already encrypted');
    }

    return this.prisma.$transaction(async (tx: PrismaClient) => {
      const updatedAccount = await tx.account.update({
        where: { id: accountId },
        data: {
          encryptionEnabled: true,
          encryptionTier: dto.tier,
        },
      });

      await tx.accountEncryptionKey.upsert({
        where: { accountId_userId: { accountId, userId } },
        create: {
          accountId,
          userId,
          wrappedAccountKey: dto.wrappedAccountKey,
          wrappedBy: userId,
          wrappingMethod: 'master_key',
        },
        update: {
          wrappedAccountKey: dto.wrappedAccountKey,
          wrappedBy: userId,
          wrappingMethod: 'master_key',
        },
      });

      // A budget's period limit has no ciphertext: a note may not stay readable from tier 1, the
      // limit itself from tier 2. The bump makes devices drop their cached copies.
      const budgetsWithLimits = { accountId, periodOverrides: { some: {} } };
      if (dto.tier >= 1) {
        // Item photos are never encrypted, so an encrypted account keeps none (ABA-1100).
        await tx.shoppingListItemPhoto.deleteMany({ where: { item: { accountId } } });
        await tx.shoppingListItem.updateMany({
          where: { accountId, photoKey: { not: null } },
          data: { photoKey: null, syncVersion: { increment: 1 } },
        });
        await tx.budget.updateMany({ where: budgetsWithLimits, data: { syncVersion: { increment: 1 } } });
        if (dto.tier >= 2) {
          await tx.budgetPeriodOverride.deleteMany({ where: { budget: { accountId } } });
        } else {
          await tx.budgetPeriodOverride.updateMany({ where: { budget: { accountId } }, data: { note: null } });
        }
      }

      if (dto.tier >= 2) {
        // Inbound e-receipts (ABA-644) cannot serve a tier-2 account: the server must not hold a
        // readable pending expense for it. Disable the addresses that target it and purge
        // their non-terminal rows, in the same transaction as the tier change.
        await tx.inboundMailAddress.updateMany({
          where: { targetAccountId: accountId, disabledAt: null },
          data: { disabledAt: new Date() },
        });
        await tx.inboundReceipt.deleteMany({
          where: { accountId, status: { notIn: ['confirmed', 'dismissed'] } },
        });
      }

      return updatedAccount;
    });
  }

  async getAccountKey(accountId: string, userId: string) {
    const key = (await this.liveKeys(accountId)).find((k) => k.userId === userId);

    if (!key) {
      throw new NotFoundException('Account encryption key not found for this user');
    }

    return key;
  }

  async getAccountEncryptionStatus(accountId: string) {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
      select: {
        id: true,
        encryptionEnabled: true,
        encryptionTier: true,
        keyRotationNeeded: true,
      },
    });

    if (!account) {
      throw new NotFoundException('Account not found');
    }

    // Get the current key version from the latest encryption key
    let keyVersion = 0;
    if (account.encryptionEnabled) {
      const latestKey = await this.prisma.accountEncryptionKey.findFirst({
        where: { accountId },
        orderBy: { keyVersion: 'desc' },
        select: { keyVersion: true },
      });
      keyVersion = latestKey?.keyVersion ?? 0;
    }

    return {
      encryptionEnabled: account.encryptionEnabled,
      encryptionTier: account.encryptionTier,
      keyVersion,
      keyRotationNeeded: account.keyRotationNeeded,
    };
  }

  async grantKey(accountId: string, userId: string, callerRole: string, dto: GrantKeyDto) {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
    });

    if (!account) {
      throw new NotFoundException('Account not found');
    }

    if (!account.encryptionEnabled) {
      throw new BadRequestException('Encryption is not enabled for this account');
    }

    // Verify target user is a member of the account
    const membership = await this.prisma.accountMember.findUnique({
      where: { accountId_userId: { accountId, userId: dto.targetUserId } },
    });

    if (!membership) {
      throw new BadRequestException('Target user is not a member of this account');
    }

    const keys = await this.liveKeys(accountId);
    // An owner who reset encryption can get the key back only from a member who still holds it.
    if (!keys.some((k) => k.userId === userId)) {
      throw new ForbiddenException('Only a member who holds the account key can pass it on');
    }
    if (callerRole !== 'owner' && membership.role !== 'owner') {
      throw new ForbiddenException('Only the account owner can grant a key to this member');
    }

    if (keys.some((k) => k.userId === dto.targetUserId)) {
      throw new ConflictException('Encryption key already exists for this user');
    }

    const granter = await this.prisma.userEncryptionProfile.findUnique({
      where: { userId },
      select: { publicKeyX25519: true },
    });
    if (!granter) {
      throw new BadRequestException('Set up encryption before granting a key');
    }

    // Get current key version
    const latestKey = await this.prisma.accountEncryptionKey.findFirst({
      where: { accountId },
      orderBy: { keyVersion: 'desc' },
      select: { keyVersion: true },
    });

    const data = {
      wrappedAccountKey: dto.wrappedAccountKey,
      // The member needs the granter's public key to open this, also after the granter resets.
      wrappedBy: dto.wrappingMethod === 'ecdh' ? granter.publicKeyX25519 : userId,
      wrappingMethod: dto.wrappingMethod,
      keyVersion: latestKey?.keyVersion ?? 1,
    };
    // An upsert: a dead key of the member may still occupy the row.
    return this.prisma.accountEncryptionKey.upsert({
      where: { accountId_userId: { accountId, userId: dto.targetUserId } },
      create: { accountId, userId: dto.targetUserId, ...data },
      update: data,
    });
  }

  /** An owner sees every member without a key, anyone else only an owner without one. */
  async getPendingGrants(accountId: string, callerRole: string) {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
    });

    if (!account) {
      throw new NotFoundException('Account not found');
    }

    if (!account.encryptionEnabled) {
      throw new BadRequestException('Encryption is not enabled for this account');
    }

    // Find members who don't have encryption keys yet
    const members = await this.prisma.accountMember.findMany({
      where: { accountId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            encryptionProfile: {
              select: {
                publicKeyX25519: true,
              },
            },
          },
        },
      },
    });

    const existingKeys = await this.liveKeys(accountId);

    const usersWithKeys = new Set(existingKeys.map((k) => k.userId));

    return members
      .filter((m) => !usersWithKeys.has(m.userId) && (callerRole === 'owner' || m.role === 'owner'))
      .map((m) => ({
        userId: m.user.id,
        name: m.user.name,
        email: m.user.email,
        role: m.role,
        publicKeyX25519: m.user.encryptionProfile?.publicKeyX25519 ?? null,
        hasEncryptionProfile: !!m.user.encryptionProfile,
      }));
  }

  async rotateAccountKey(
    accountId: string,
    userId: string,
    dto: RotateAccountKeyDto,
  ) {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
    });

    if (!account) {
      throw new NotFoundException('Account not found');
    }

    if (!account.encryptionEnabled) {
      throw new BadRequestException('Encryption is not enabled for this account');
    }

    // Get current key version
    const latestKey = await this.prisma.accountEncryptionKey.findFirst({
      where: { accountId },
      orderBy: { keyVersion: 'desc' },
      select: { keyVersion: true },
    });

    const newKeyVersion = (latestKey?.keyVersion ?? 0) + 1;

    return this.prisma.$transaction(async (tx: PrismaClient) => {
      // Update all wrapped keys
      for (const entry of dto.wrappedKeys) {
        await tx.accountEncryptionKey.upsert({
          where: { accountId_userId: { accountId, userId: entry.userId } },
          update: {
            wrappedAccountKey: entry.wrappedAccountKey,
            wrappedBy: userId,
            keyVersion: newKeyVersion,
          },
          create: {
            accountId,
            userId: entry.userId,
            wrappedAccountKey: entry.wrappedAccountKey,
            wrappedBy: userId,
            wrappingMethod: 'public_key',
            keyVersion: newKeyVersion,
          },
        });
      }

      // Set keyRotationNeeded to false
      await tx.account.update({
        where: { id: accountId },
        data: { keyRotationNeeded: false },
      });

      return { keyVersion: newKeyVersion };
    });
  }

  async getMemberPublicKeys(accountId: string) {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
    });

    if (!account) {
      throw new NotFoundException('Account not found');
    }

    const members = await this.prisma.accountMember.findMany({
      where: { accountId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            encryptionProfile: {
              select: {
                publicKeyX25519: true,
              },
            },
          },
        },
      },
    });

    return members
      .filter((m) => !!m.user.encryptionProfile)
      .map((m) => ({
        userId: m.user.id,
        name: m.user.name,
        email: m.user.email,
        publicKeyX25519: m.user.encryptionProfile!.publicKeyX25519,
      }));
  }

  async setupRecovery(userId: string, dto: SetupRecoveryDto) {
    const profile = await this.prisma.userEncryptionProfile.findUnique({
      where: { userId },
    });

    if (!profile) {
      throw new NotFoundException('Encryption profile not found');
    }

    const recoveryKeyHash = await bcrypt.hash(dto.recoveryKeyPlaintext, 12);

    return this.prisma.userEncryptionProfile.update({
      where: { userId },
      data: {
        recoveryKeyHash,
        wrappedMasterKeyByRecovery: dto.wrappedMasterKeyByRecovery,
      },
    });
  }

  async resetProfile(userId: string) {
    const profile = await this.prisma.userEncryptionProfile.findUnique({
      where: { userId },
    });

    if (!profile) {
      return { deleted: false };
    }

    // The account keys were sealed by this profile, so nobody can open them any more. An account
    // left without a single holder cannot be encrypted: it goes back to tier 0.
    await this.prisma.$transaction(async (tx: PrismaClient) => {
      const held = await tx.accountEncryptionKey.findMany({ where: { userId }, select: { accountId: true } });
      await tx.accountEncryptionKey.deleteMany({ where: { userId } });
      await tx.account.updateMany({
        where: { id: { in: held.map((k) => k.accountId) }, encryptionKeys: { none: {} } },
        data: { encryptionEnabled: false, encryptionTier: 0, keyRotationNeeded: false },
      });
      await tx.userEncryptionProfile.delete({ where: { userId } });
    });

    return { deleted: true };
  }

  async recover(userId: string, dto: RecoverEncryptionDto) {
    await this.checkRecoveryRateLimit(userId);

    const profile = await this.prisma.userEncryptionProfile.findUnique({
      where: { userId },
    });

    if (!profile) {
      throw new NotFoundException('Encryption profile not found');
    }

    if (!profile.recoveryKeyHash || !profile.wrappedMasterKeyByRecovery) {
      throw new BadRequestException('Recovery has not been set up for this account');
    }

    // Before the check: such a key was sent as shown, a current one is sent as a verifier.
    if (!profile.wrappedMasterKeyByRecovery.startsWith(USABLE_RECOVERY_PREFIX)) {
      throw new BadRequestException({
        code: 'RECOVERY_KEY_OUTDATED',
        message: 'This recovery key was issued by an older version and cannot restore access',
      });
    }

    const isValid = await bcrypt.compare(dto.recoveryKey, profile.recoveryKeyHash);

    if (!isValid) {
      throw new BadRequestException({ code: 'INVALID_RECOVERY_KEY', message: 'Invalid recovery key' });
    }

    const accountKeys = await this.prisma.accountEncryptionKey.findMany({
      where: { userId, wrappingMethod: 'master_key' },
      select: { accountId: true, wrappedAccountKey: true },
    });

    return {
      pbkdf2Salt: profile.pbkdf2Salt,
      publicKeyX25519: profile.publicKeyX25519,
      publicKeyEd25519: profile.publicKeyEd25519,
      wrappedPrivateKeyX25519: profile.wrappedPrivateKeyX25519,
      wrappedPrivateKeyEd25519: profile.wrappedPrivateKeyEd25519,
      wrappedMasterKeyByRecovery: profile.wrappedMasterKeyByRecovery,
      keyVersion: profile.keyVersion,
      accountKeys,
    };
  }

  /**
   * Stores the profile, the new recovery key and the re-wrapped account keys together: a profile
   * saved without its account keys would leave them sealed by a key that no longer exists.
   */
  async completeRecovery(userId: string, dto: CompleteRecoveryDto) {
    const recoveryKeyHash = await bcrypt.hash(dto.recoveryKeyPlaintext, 12);

    await this.prisma.$transaction(async (tx: PrismaClient) => {
      const { count } = await tx.userEncryptionProfile.updateMany({
        where: { userId },
        data: {
          pbkdf2Salt: dto.pbkdf2Salt,
          publicKeyX25519: dto.publicKeyX25519,
          publicKeyEd25519: dto.publicKeyEd25519,
          wrappedPrivateKeyX25519: dto.wrappedPrivateKeyX25519,
          wrappedPrivateKeyEd25519: dto.wrappedPrivateKeyEd25519,
          recoveryKeyHash,
          wrappedMasterKeyByRecovery: dto.wrappedMasterKeyByRecovery,
          keyVersion: { increment: 1 },
        },
      });
      if (count === 0) throw new NotFoundException('Encryption profile not found');

      for (const key of dto.accountKeys) {
        await tx.accountEncryptionKey.updateMany({
          where: { accountId: key.accountId, userId, wrappingMethod: 'master_key' },
          data: { wrappedAccountKey: key.wrappedAccountKey },
        });
      }
    });

    return { success: true };
  }
}
