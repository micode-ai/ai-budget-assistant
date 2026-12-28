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
} from './dto';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const RECOVERY_RATE_LIMIT_MAX_ATTEMPTS = 5;
const RECOVERY_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

export const recoveryRateLimitKey = (email: string) => `enc:recovery:${email}`;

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
  async assertAccountAccess(accountId: string, userId: string, requiredRole?: 'owner'): Promise<void> {
    const member = await this.prisma.accountMember.findUnique({
      where: { accountId_userId: { accountId, userId } },
      select: { role: true },
    });
    if (!member) throw new ForbiddenException('Not a member of this account');
    if (requiredRole === 'owner' && member.role !== 'owner') {
      throw new ForbiddenException('Only the account owner can do this');
    }
  }

  private async checkRecoveryRateLimit(email: string): Promise<void> {
    const tooManyAttempts = () =>
      new HttpException('Too many recovery attempts. Please try again later.', HttpStatus.TOO_MANY_REQUESTS);

    let totalHits: number;
    try {
      totalHits = await this.cache.incrementWindow(recoveryRateLimitKey(email), RECOVERY_RATE_LIMIT_WINDOW_MS);
    } catch (err) {
      // Redis is unreachable — fail closed. This is a brute-force guard on
      // recovering a user's E2EE keys, not a best-effort cache: letting the
      // attempt through on a Redis outage is exactly the failure mode this
      // fix exists to close.
      this.logger.error(`recovery rate limit check failed for ${email}: ${(err as Error).message}`);
      throw tooManyAttempts();
    }

    if (totalHits > RECOVERY_RATE_LIMIT_MAX_ATTEMPTS) {
      throw tooManyAttempts();
    }
  }

  async setupEncryption(userId: string, dto: SetupEncryptionDto) {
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
    const key = await this.prisma.accountEncryptionKey.findUnique({
      where: { accountId_userId: { accountId, userId } },
    });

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

  async grantKey(accountId: string, userId: string, dto: GrantKeyDto) {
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

    // Check if key already exists
    const existingKey = await this.prisma.accountEncryptionKey.findUnique({
      where: { accountId_userId: { accountId, userId: dto.targetUserId } },
    });

    if (existingKey) {
      throw new ConflictException('Encryption key already exists for this user');
    }

    // Get current key version
    const latestKey = await this.prisma.accountEncryptionKey.findFirst({
      where: { accountId },
      orderBy: { keyVersion: 'desc' },
      select: { keyVersion: true },
    });

    return this.prisma.accountEncryptionKey.create({
      data: {
        accountId,
        userId: dto.targetUserId,
        wrappedAccountKey: dto.wrappedAccountKey,
        wrappedBy: userId,
        wrappingMethod: dto.wrappingMethod,
        keyVersion: latestKey?.keyVersion ?? 1,
      },
    });
  }

  async getPendingGrants(accountId: string) {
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

    const existingKeys = await this.prisma.accountEncryptionKey.findMany({
      where: { accountId },
      select: { userId: true },
    });

    const usersWithKeys = new Set(existingKeys.map((k) => k.userId));

    return members
      .filter((m) => !usersWithKeys.has(m.userId))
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

    await this.prisma.userEncryptionProfile.delete({
      where: { userId },
    });

    return { deleted: true };
  }

  async recover(dto: RecoverEncryptionDto) {
    await this.checkRecoveryRateLimit(dto.email);

    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: { id: true },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const profile = await this.prisma.userEncryptionProfile.findUnique({
      where: { userId: user.id },
    });

    if (!profile) {
      throw new NotFoundException('Encryption profile not found');
    }

    if (!profile.recoveryKeyHash || !profile.wrappedMasterKeyByRecovery) {
      throw new BadRequestException('Recovery has not been set up for this account');
    }

    const isValid = await bcrypt.compare(dto.recoveryKey, profile.recoveryKeyHash);

    if (!isValid) {
      throw new BadRequestException('Invalid recovery key');
    }

    return {
      pbkdf2Salt: profile.pbkdf2Salt,
      publicKeyX25519: profile.publicKeyX25519,
      publicKeyEd25519: profile.publicKeyEd25519,
      wrappedPrivateKeyX25519: profile.wrappedPrivateKeyX25519,
      wrappedPrivateKeyEd25519: profile.wrappedPrivateKeyEd25519,
      wrappedMasterKeyByRecovery: profile.wrappedMasterKeyByRecovery,
      keyVersion: profile.keyVersion,
    };
  }
}
