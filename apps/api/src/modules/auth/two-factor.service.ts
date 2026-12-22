import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { decryptToken, encryptToken } from '../slack/helpers/token-crypto';
import {
  buildOtpauthUri,
  generateRecoveryCodes,
  generateTotpSecret,
  hashRecoveryCode,
  matchTotpStep,
} from './totp.util';

/** Code attempts per user. A success clears them, so only failures accumulate. */
export const CODE_ATTEMPT_LIMITS = [
  { bucket: '2fa-code', max: 5, windowMs: 15 * 60 * 1000 },
  { bucket: '2fa-code-day', max: 30, windowMs: 24 * 60 * 60 * 1000 },
];
const PASSWORD_ATTEMPTS = { bucket: '2fa-password', max: 5, windowMs: 15 * 60 * 1000 };

export type SecondFactorMethod = 'totp' | 'recovery';

@Injectable()
export class TwoFactorService {
  private readonly logger = new Logger(TwoFactorService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
    private readonly config: ConfigService,
  ) {}

  async status(userId: string) {
    const [user, row] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } }),
      this.prisma.userTwoFactor.findUnique({ where: { userId } }),
    ]);
    const enabled = !!row?.enabledAt;
    return {
      enabled,
      available: this.encKey() !== null,
      hasPassword: !!user?.passwordHash,
      recoveryCodesLeft: enabled ? row!.recoveryCodeHashes.length : 0,
    };
  }

  async isEnabled(userId: string): Promise<boolean> {
    const row = await this.prisma.userTwoFactor.findUnique({ where: { userId }, select: { enabledAt: true } });
    return !!row?.enabledAt;
  }

  /**
   * Starts (or restarts) enrolment. Asks for the password: a stolen session alone must not be
   * able to add a factor the owner does not hold and lock them out.
   */
  async setup(userId: string, password: string) {
    const key = this.requireEncKey();
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, passwordHash: true },
    });
    if (!user?.passwordHash) {
      throw new BadRequestException({
        message: 'Two-factor sign-in needs a password',
        code: 'TWO_FACTOR_NO_PASSWORD',
      });
    }

    await this.countAttempt(PASSWORD_ATTEMPTS, userId);
    if (!(await bcrypt.compare(password, user.passwordHash))) {
      throw new BadRequestException({ message: 'Current password is incorrect', code: 'TWO_FACTOR_WRONG_PASSWORD' });
    }
    if (await this.isEnabled(userId)) {
      throw new ConflictException({ message: 'Two-factor sign-in is already on', code: 'TWO_FACTOR_ALREADY_ENABLED' });
    }

    const secret = generateTotpSecret();
    const data = { secretEnc: encryptToken(secret, key), enabledAt: null, recoveryCodeHashes: [], lastUsedStep: null };
    await this.prisma.userTwoFactor.upsert({ where: { userId }, create: { userId, ...data }, update: data });
    return { secret, otpauthUri: buildOtpauthUri(secret, user.email) };
  }

  /** Confirms enrolment with a first code and returns the recovery codes, this once. */
  async enable(userId: string, code: string) {
    const row = await this.prisma.userTwoFactor.findUnique({ where: { userId } });
    if (!row || row.enabledAt) {
      throw new BadRequestException({ message: 'No enrolment in progress', code: 'TWO_FACTOR_NOT_PENDING' });
    }
    // Read first: a server that cannot decrypt must not spend the user's attempts.
    const secret = this.readSecret(row.secretEnc);
    await this.countCodeAttempt(userId);
    const step = matchTotpStep(secret, code.replace(/\s/g, ''));
    if (step === null) throw this.invalidCode();

    const recoveryCodes = generateRecoveryCodes();
    // `secretEnc` in the filter: a setup restarted meanwhile must not be enabled by the old secret's code.
    const updated = await this.prisma.userTwoFactor.updateMany({
      where: { userId, enabledAt: null, secretEnc: row.secretEnc },
      data: {
        enabledAt: new Date(),
        lastUsedStep: step,
        recoveryCodeHashes: recoveryCodes.map(hashRecoveryCode),
      },
    });
    if (updated.count !== 1) {
      throw new BadRequestException({ message: 'No enrolment in progress', code: 'TWO_FACTOR_NOT_PENDING' });
    }
    await this.clearCodeAttempts(userId);
    return { recoveryCodes };
  }

  /**
   * Spends a code: a TOTP step is accepted once, a recovery code is removed. Both writes are
   * conditional, so two concurrent requests with the same code cannot both pass.
   */
  async consumeCode(userId: string, code: string): Promise<SecondFactorMethod> {
    const row = await this.prisma.userTwoFactor.findUnique({ where: { userId } });
    if (!row?.enabledAt) {
      throw new BadRequestException({ message: 'Two-factor sign-in is not on', code: 'TWO_FACTOR_NOT_ENABLED' });
    }
    const value = code.replace(/\s/g, '');
    const isTotp = /^\d{6}$/.test(value);
    // Read first: with a lost key, 503s must not use up the attempts a recovery code needs.
    const secret = isTotp ? this.readSecret(row.secretEnc) : '';
    await this.countCodeAttempt(userId);

    let method: SecondFactorMethod;
    if (isTotp) {
      const step = matchTotpStep(secret, value);
      if (step === null) throw this.invalidCode();
      const spent = await this.prisma.userTwoFactor.updateMany({
        where: { userId, OR: [{ lastUsedStep: null }, { lastUsedStep: { lt: step } }] },
        data: { lastUsedStep: step },
      });
      if (spent.count !== 1) throw this.invalidCode();
      method = 'totp';
    } else {
      // Needs no encryption key, so it still works if TOTP_ENC_KEY is lost.
      const hash = hashRecoveryCode(value);
      if (!row.recoveryCodeHashes.includes(hash)) throw this.invalidCode();
      const spent = await this.prisma.userTwoFactor.updateMany({
        where: { userId, recoveryCodeHashes: { equals: row.recoveryCodeHashes } },
        data: { recoveryCodeHashes: row.recoveryCodeHashes.filter((h) => h !== hash) },
      });
      if (spent.count !== 1) throw this.invalidCode();
      method = 'recovery';
    }

    await this.clearCodeAttempts(userId);
    return method;
  }

  async remove(userId: string): Promise<void> {
    await this.prisma.userTwoFactor.deleteMany({ where: { userId } });
  }

  private invalidCode() {
    return new BadRequestException({ message: 'Invalid two-factor code', code: 'TWO_FACTOR_INVALID_CODE' });
  }

  private async countCodeAttempt(userId: string): Promise<void> {
    for (const limit of CODE_ATTEMPT_LIMITS) await this.countAttempt(limit, userId);
  }

  /** Also called after a password reset, so someone who had the old password cannot keep the owner out. */
  async clearCodeAttempts(userId: string): Promise<void> {
    await this.cache.del(...CODE_ATTEMPT_LIMITS.map((l) => `auth:rl:${l.bucket}:${userId}`));
  }

  /** Fails CLOSED: an uncounted guess at a 6-digit code is the attack itself. */
  private async countAttempt(limit: { bucket: string; max: number; windowMs: number }, userId: string) {
    let attempts: number;
    try {
      attempts = await this.cache.incrementWindow(`auth:rl:${limit.bucket}:${userId}`, limit.windowMs);
    } catch (err) {
      this.logger.warn(`rate limit ${limit.bucket} unavailable, refusing: ${(err as Error).message}`);
      attempts = Number.POSITIVE_INFINITY;
    }
    if (attempts > limit.max) {
      throw new HttpException('Too many attempts. Please try again later.', HttpStatus.TOO_MANY_REQUESTS);
    }
  }

  /** `TOTP_ENC_KEY`, or null when unset or not 32 bytes: enrolment is then unavailable. */
  private encKey(): string | null {
    const key = this.config.get<string>('TOTP_ENC_KEY')?.trim();
    if (!key) return null;
    const bytes = /^[0-9a-fA-F]{64}$/.test(key) ? 32 : Buffer.from(key, 'base64').length;
    return bytes === 32 ? key : null;
  }

  private requireEncKey(): string {
    const key = this.encKey();
    if (!key) {
      throw new ServiceUnavailableException({
        message: 'Two-factor sign-in is not available',
        code: 'TWO_FACTOR_UNAVAILABLE',
      });
    }
    return key;
  }

  private readSecret(secretEnc: string): string {
    const secret = decryptToken(secretEnc, this.requireEncKey());
    if (!secret) {
      this.logger.error('A TOTP secret could not be decrypted — was TOTP_ENC_KEY changed?');
      throw new ServiceUnavailableException({
        message: 'Two-factor sign-in is not available',
        code: 'TWO_FACTOR_UNAVAILABLE',
      });
    }
    return secret;
  }
}
