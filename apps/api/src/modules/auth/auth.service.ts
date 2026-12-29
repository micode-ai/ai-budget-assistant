import { Injectable, Logger, UnauthorizedException, ConflictException, BadRequestException, HttpException, HttpStatus, Inject, forwardRef } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { randomInt } from 'crypto';
import { promises as dnsPromises } from 'dns';
import type { User } from '@prisma/client';
import { MailService } from '../mail/mail.service';
import { UsersService } from '../users/users.service';
import { AccountsService } from '../accounts/accounts.service';
import { TelegramService } from '../telegram/telegram.service';
import { AdminGateway } from '../admin/admin.gateway';
import { ReferralsService } from '../referrals/referrals.service';
import { RegisterDto, LoginDto, ChangeEmailRequestDto, ChangeEmailConfirmDto, GoogleAuthDto, ChangePasswordDto } from './dto';
import { GoogleTokenVerifier } from './google-token-verifier';
import { CacheService } from '../../common/cache/cache.service';
import { tokenVersionMatches } from './token-version.util';
import { TwoFactorService } from './two-factor.service';
import { passwordChangedEmailCopy } from '../mail/password-changed-email-i18n';
import { logFireAndForget } from '../../common/utils/fire-and-forget';


const AUTH_RATE_WINDOW_MS = 15 * 60 * 1000;
/** Login attempts per e-mail and per client IP in the window (ABA-808). */
export const LOGIN_ATTEMPTS_PER_EMAIL = 10;
export const LOGIN_ATTEMPTS_PER_IP = 50;
/** How long the password step stays good while the user fetches a code. */
const TWO_FACTOR_CHALLENGE_TTL = '5m';
@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly usersService: UsersService,
    private readonly accountsService: AccountsService,
    private readonly telegramService: TelegramService,
    private readonly mailService: MailService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    @Inject(forwardRef(() => AdminGateway))
    private readonly adminGateway: AdminGateway,
    private readonly referralsService: ReferralsService,
    private readonly googleVerifier: GoogleTokenVerifier,
    private readonly cache: CacheService,
    private readonly twoFactor: TwoFactorService,
  ) {}

  /**
   * Auth rate limits (ABA-808), counted in Redis so they survive a deploy and are shared
   * by every API process — they used to be per-instance Maps, reset on each restart.
   * `failOpen` is only for login: there bcrypt still slows guessing and a Redis outage
   * must not lock every user out. Code checks (verify, reset, e-mail change) fail
   * CLOSED, because an uncounted attempt against a 6-digit code is the attack itself.
   */
  private async checkRateLimit(bucket: string, key: string, maxAttempts: number, failOpen = false): Promise<void> {
    let attempts: number;
    try {
      attempts = await this.cache.incrementWindow(`auth:rl:${bucket}:${key.toLowerCase()}`, AUTH_RATE_WINDOW_MS);
    } catch (err) {
      if (failOpen) {
        this.logger.warn(`auth rate limit ${bucket} unavailable, allowing: ${(err as Error).message}`);
        return;
      }
      throw new HttpException('Too many attempts. Please try again later.', HttpStatus.TOO_MANY_REQUESTS);
    }
    if (attempts > maxAttempts) {
      throw new HttpException('Too many attempts. Please try again later.', HttpStatus.TOO_MANY_REQUESTS);
    }
  }

  async register(dto: RegisterDto) {
    // Check if user exists
    const existingUser = await this.usersService.findByEmail(dto.email);
    if (existingUser) {
      throw new ConflictException('User with this email already exists');
    }

    // Verify email domain exists (MX record check)
    const domain = dto.email.split('@')[1];
    try {
      const mx = await dnsPromises.resolveMx(domain);
      if (!mx || mx.length === 0) {
        throw new BadRequestException('Email domain does not exist or cannot receive emails');
      }
    } catch {
      throw new BadRequestException('Invalid email domain or mail server not found');
    }

    // Hash password
    const passwordHash = await bcrypt.hash(dto.password, 12);

    // Create verification code
    const verificationCode = randomInt(100000, 999999).toString();
    const verificationCodeHash = await bcrypt.hash(verificationCode, 12);
    const verificationExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    // Create user
    const user = await this.usersService.create({
      email: dto.email,
      passwordHash,
      name: dto.name,
      currencyCode: dto.currencyCode,
      timezone: dto.timezone,
      emailVerificationCode: verificationCodeHash,
      emailVerificationExpiresAt: verificationExpiresAt,
      // Attribution rides along with the row that is being created anyway. It must never
      // be able to fail a signup, which is why the DTO validates charset and not values.
      acquisitionSource: dto.acquisition?.src,
      acquisitionLocation: dto.acquisition?.loc,
      acquisitionLanguage: dto.acquisition?.lang,
      acquisitionPlan: dto.acquisition?.plan,
      acquisitionReferrerRaw: dto.acquisition?.referrerRaw,
    });

    // Send verification email
    await this.mailService.sendVerificationEmail(user.email, verificationCode);

    // Notify about new registration
    this.telegramService.notifyNewUser(user.name, user.email);
    this.adminGateway.emitNewUser({
      userId: user.id,
      name: user.name,
      email: user.email,
      createdAt: new Date().toISOString(),
    });

    // Apply referral code if provided
    if (dto.referralCode) {
      await this.referralsService.applyReferralCode(user.id, dto.referralCode);
    }

    // Create default personal account
    const defaultAccount = await this.accountsService.createDefaultAccount(
      user.id,
      dto.currencyCode || 'USD',
      dto.language || 'en',
    );

    // Generate tokens
    const tokens = await this.generateTokens(user.id, user.email, user.tokenVersion);

    // Load all accounts
    const accounts = await this.accountsService.findAllForUser(user.id);

    return {
      accessToken: user.isVerified ? tokens.accessToken : '',
      refreshToken: user.isVerified ? tokens.refreshToken : '',
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        currencyCode: user.currencyCode,
        defaultAccountId: defaultAccount.id,
        isVerified: user.isVerified,
        themeMode: user.themeMode,
        accentColor: user.accentColor,
        paymentMethod: user.paymentMethod,
        paymentHandle: user.paymentHandle,
      },
      accounts: user.isVerified ? accounts : [],
    };
  }

  async login(dto: LoginDto, ip?: string) {
    // Online password guessing (ABA-808): per address and per client IP, counted in Redis.
    await this.checkRateLimit('login-email', dto.email, LOGIN_ATTEMPTS_PER_EMAIL, true);
    if (ip) await this.checkRateLimit('login-ip', ip, LOGIN_ATTEMPTS_PER_IP, true);

    // Find user
    const user = await this.usersService.findByEmail(dto.email);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (!user.passwordHash) {
      throw new UnauthorizedException('Use Google sign-in for this account');
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Check if user is active
    if (!user.isVerified) {
      // Still return user info so the app can redirect to verification
      const accounts = await this.accountsService.findAllForUser(user.id);
      const defaultAccount = accounts.find(a => a.type === 'personal') || accounts[0];
      
      return {
        accessToken: '', // No access until verified
        refreshToken: '',
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          currencyCode: user.currencyCode,
          defaultAccountId: defaultAccount?.id,
          isVerified: false,
          themeMode: user.themeMode,
          accentColor: user.accentColor,
          paymentMethod: user.paymentMethod,
          paymentHandle: user.paymentHandle,
        },
        accounts: [],
      };
    }
    if (!user.isActive) {
      throw new UnauthorizedException('Account is deactivated');
    }

    // Second factor: the password alone gets a challenge, never a token. Google sign-in,
    // refresh and restore credentials deliberately do not come through here.
    if (await this.twoFactor.isEnabled(user.id)) {
      const challengeToken = await this.jwtService.signAsync(
        { sub: user.id, tv: user.tokenVersion },
        { secret: this.challengeSecret(), expiresIn: TWO_FACTOR_CHALLENGE_TTL },
      );
      return { twoFactorRequired: true as const, challengeToken };
    }

    // Update last active timestamp
    this.usersService.updateLastSync(user.id).catch(() => null);

    // Generate tokens
    const tokens = await this.generateTokens(user.id, user.email, user.tokenVersion);

    // Load all accounts
    const accounts = await this.accountsService.findAllForUser(user.id);

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        currencyCode: user.currencyCode,
        defaultAccountId: user.defaultAccountId,
        isVerified: true,
        themeMode: user.themeMode,
        accentColor: user.accentColor,
        paymentMethod: user.paymentMethod,
        paymentHandle: user.paymentHandle,
      },
      accounts,
    };
  }

  /** The second step of `login` for an enrolled user. */
  async completeTwoFactorLogin(challengeToken: string, code: string) {
    let payload: { sub: string; tv?: number };
    try {
      payload = this.jwtService.verify(challengeToken, { secret: this.challengeSecret() });
    } catch {
      throw this.challengeExpired();
    }

    let user = await this.usersService.findById(payload.sub);
    // A password reset since the first step bumped `tokenVersion`: the old password's challenge dies.
    if (!user || !user.isActive || !tokenVersionMatches(payload, user)) {
      throw this.challengeExpired();
    }

    let method: 'totp' | 'recovery';
    try {
      method = await this.twoFactor.consumeCode(user.id, code);
    } catch (err) {
      const body = err instanceof BadRequestException ? (err.getResponse() as { code?: string }) : null;
      // Unauthenticated route: a wrong code is a failed sign-in.
      if (body?.code === 'TWO_FACTOR_INVALID_CODE') throw new UnauthorizedException(body);
      throw err;
    }

    // A spent recovery code may mean the phone is gone: end the other sessions.
    if (method === 'recovery') user = await this.usersService.bumpTokenVersion(user.id);

    this.usersService.updateLastSync(user.id).catch(() => null);

    const { recoveryCodesLeft } = await this.twoFactor.status(user.id);
    return {
      ...(await this.buildAuthResponse(user)),
      recoveryCodeUsed: method === 'recovery',
      recoveryCodesLeft,
    };
  }

  /**
   * Turns 2FA on. Other sessions end: one opened with a stolen password would otherwise
   * refresh forever without ever meeting the prompt.
   */
  async enableTwoFactor(userId: string, code: string) {
    const user = await this.usersService.findById(userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedException();
    }
    const { recoveryCodes } = await this.twoFactor.enable(user.id, code);
    const updated = await this.usersService.bumpTokenVersion(user.id);
    const tokens = await this.generateTokens(user.id, user.email, updated.tokenVersion);
    return { recoveryCodes, ...tokens };
  }

  /** Turns 2FA off with a current or recovery code, ends every other session, keeps this one. */
  async disableTwoFactor(userId: string, code: string) {
    const user = await this.usersService.findById(userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedException();
    }
    await this.twoFactor.consumeCode(user.id, code);
    await this.twoFactor.remove(user.id);
    const updated = await this.usersService.bumpTokenVersion(user.id);
    return this.generateTokens(user.id, user.email, updated.tokenVersion);
  }

  /** Not `JWT_SECRET` itself, so a challenge can never pass as an access token. */
  private challengeSecret(): string {
    return `${this.configService.get<string>('JWT_SECRET')}:2fa-challenge`;
  }

  private challengeExpired() {
    return new UnauthorizedException({
      message: 'Sign-in expired, please enter your password again',
      code: 'TWO_FACTOR_CHALLENGE_EXPIRED',
    });
  }

  async googleLogin(dto: GoogleAuthDto) {
    const payload = await this.googleVerifier.verify(dto.idToken);

    if (!payload.email || payload.email_verified !== true) {
      throw new UnauthorizedException('Google account email is not verified');
    }

    const email = payload.email.toLowerCase();
    const googleId = payload.sub;
    const name = payload.name || email.split('@')[0];

    // 1. Existing Google user
    let user = await this.usersService.findByGoogleId(googleId);

    // 2. Auto-link to an existing password account by verified email
    if (!user) {
      const byEmail = await this.usersService.findByEmail(email);
      if (byEmail) {
        if (!byEmail.isActive) {
          throw new UnauthorizedException('Account is deactivated');
        }
        user = byEmail.isVerified
          ? await this.usersService.update(byEmail.id, { googleId })
          // Never verified: its password was never proven to belong to this e-mail's owner (ABA-808).
          : await this.usersService.claimUnverifiedForGoogle(byEmail.id, googleId);
      }
    }

    // 3. Brand-new user — create with defaults
    let createdAccountId: string | undefined;
    if (!user) {
      user = await this.usersService.create({
        email,
        name,
        googleId,
        isVerified: true,
        currencyCode: dto.currencyCode,
        language: dto.language,
        // Google sign-in never passes through register()/verifyEmail(), so it needs its
        // own copy — omit it here and every Google signup reads as unattributed.
        acquisitionSource: dto.acquisition?.src,
        acquisitionLocation: dto.acquisition?.loc,
        acquisitionLanguage: dto.acquisition?.lang,
        acquisitionPlan: dto.acquisition?.plan,
        acquisitionReferrerRaw: dto.acquisition?.referrerRaw,
      });

      this.telegramService.notifyNewUser(user.name, user.email);
      this.adminGateway.emitNewUser({
        userId: user.id,
        name: user.name,
        email: user.email,
        createdAt: new Date().toISOString(),
      });

      if (dto.referralCode) {
        await this.referralsService.applyReferralCode(user.id, dto.referralCode);
      }

      const defaultAccount = await this.accountsService.createDefaultAccount(
        user.id,
        dto.currencyCode || 'USD',
        dto.language || 'en',
      );
      createdAccountId = defaultAccount.id;
    }

    if (!user.isActive) {
      throw new UnauthorizedException('Account is deactivated');
    }

    this.usersService.updateLastSync(user.id).catch(() => null);

    return this.buildAuthResponse(user, createdAccountId);
  }

  /**
   * The shared session assembly for `googleLogin` and the restore-credential
   * login (`register`, `login`, and `verifyEmail` still assemble their
   * response inline) — so those two, at least, cannot drift into reporting
   * different user blocks for the same account.
   */
  async buildAuthResponse(user: User, overrideDefaultAccountId?: string) {
    const tokens = await this.generateTokens(user.id, user.email, user.tokenVersion);
    const accounts = await this.accountsService.findAllForUser(user.id);

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        currencyCode: user.currencyCode,
        defaultAccountId: user.defaultAccountId || overrideDefaultAccountId,
        isVerified: user.isVerified,
        themeMode: user.themeMode,
        accentColor: user.accentColor,
        paymentMethod: user.paymentMethod,
        paymentHandle: user.paymentHandle,
      },
      accounts,
    };
  }

  async refreshToken(refreshToken: string) {
    try {
      const payload = this.jwtService.verify(refreshToken, {
        secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
      });

      const user = await this.usersService.findById(payload.sub);
      if (!user || !user.isActive || !tokenVersionMatches(payload, user)) {
        throw new UnauthorizedException('Invalid refresh token');
      }

      // Update last active timestamp on token refresh (biometric login)
      this.usersService.updateLastSync(user.id).catch(() => null);

      const tokens = await this.generateTokens(user.id, user.email, user.tokenVersion);

      // Sliding session (client "do aplikacji ciągle trzeba się logować"):
      // return a FRESH refresh token with the new access token. The mobile/web
      // clients already persist `data.refreshToken` when present
      // (http-client.refreshToken), so any user active at least once per
      // JWT_REFRESH_EXPIRES_IN window never sees a forced re-login. The tokens
      // are stateless JWTs — there is no revocation list, so the previous
      // refresh token simply remains valid until its own expiry; issuing a new
      // one extends the window without invalidating the old.
      return {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      };
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  async forgotPassword(email: string) {
    // Rate limit before user lookup to prevent enumeration via timing
    await this.checkRateLimit('reset-request', email, 3);

    const user = await this.usersService.findByEmail(email);

    // Always return success to prevent email enumeration
    if (!user || !user.isActive) {
      return { message: 'If this email is registered, a reset code has been sent' };
    }

    // Generate 6-digit code
    const code = randomInt(100000, 999999).toString();
    const codeHash = await bcrypt.hash(code, 12);
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes

    // Save to user record
    await this.usersService.updatePasswordReset(user.id, {
      passwordResetCode: codeHash,
      passwordResetExpiresAt: expiresAt,
    });

    // Send email
    await this.mailService.sendMail(
      email,
      'Your password reset code — AI Budget',
      `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 40px 20px;">
          <h2 style="color: #1a1a1a; margin-bottom: 24px;">AI Budget</h2>
          <p style="color: #333; font-size: 16px; margin-bottom: 8px;">Your password reset code:</p>
          <div style="background: #f5f5f5; border-radius: 12px; padding: 24px; text-align: center; margin: 16px 0;">
              <span style="font-family: 'SF Mono', Monaco, 'Courier New', monospace; font-size: 36px; font-weight: bold; letter-spacing: 8px; color: #1a1a1a;">${code}</span>
          </div>
          <p style="color: #666; font-size: 14px;">This code expires in 30 minutes.</p>
          <p style="color: #999; font-size: 12px; margin-top: 32px;">If you didn't request this, you can safely ignore this email.</p>
      </div>
      `,
    );

    return { message: 'If this email is registered, a reset code has been sent' };
  }

  async resetPassword(email: string, code: string, newPassword: string) {
    const user = await this.usersService.findByEmail(email);

    if (!user || !user.isActive || !user.passwordResetCode || !user.passwordResetExpiresAt) {
      throw new BadRequestException('Invalid or expired code');
    }

    // Check expiry
    if (new Date() > user.passwordResetExpiresAt) {
      throw new BadRequestException('Invalid or expired code');
    }

    await this.checkRateLimit('reset-verify', email, 5);

    // Verify code
    const isCodeValid = await bcrypt.compare(code, user.passwordResetCode);
    if (!isCodeValid) {
      throw new BadRequestException('Invalid or expired code');
    }

    // Hash new password and update
    const passwordHash = await bcrypt.hash(newPassword, 12);
    await this.usersService.updatePasswordReset(user.id, {
      passwordHash,
      passwordResetCode: null,
      passwordResetExpiresAt: null,
    });
    // Wrong two-factor codes typed with the old password must not block the new one.
    await this.twoFactor.clearCodeAttempts(user.id);

    return { message: 'Password reset successfully' };
  }

  async verifyEmail(email: string, code: string) {
    await this.checkRateLimit('verify-email', email, 10);

    const user = await this.usersService.findByEmail(email);

    if (!user || user.isVerified || !user.emailVerificationCode || !user.emailVerificationExpiresAt) {
      throw new BadRequestException('Invalid or expired verification code');
    }

    // Check expiry
    if (new Date() > user.emailVerificationExpiresAt) {
      throw new BadRequestException('Verification code has expired');
    }

    // Verify code
    const isCodeValid = await bcrypt.compare(code, user.emailVerificationCode);
    if (!isCodeValid) {
      throw new BadRequestException('Invalid verification code');
    }

    // Mark as verified
    await this.usersService.updateEmailVerification(user.id, {
      isVerified: true,
      emailVerificationCode: null,
      emailVerificationExpiresAt: null,
    });

    // Generate tokens so the user can proceed without re-login
    const tokens = await this.generateTokens(user.id, user.email, user.tokenVersion);
    const accounts = await this.accountsService.findAllForUser(user.id);

    return {
      message: 'Email verified successfully',
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        currencyCode: user.currencyCode,
        defaultAccountId: user.defaultAccountId,
        isVerified: true,
        themeMode: user.themeMode,
        accentColor: user.accentColor,
        paymentMethod: user.paymentMethod,
        paymentHandle: user.paymentHandle,
      },
      accounts,
    };
  }

  async resendVerificationEmail(email: string) {
    // Before the lookup, as in forgotPassword: a 429 only for known addresses would reveal them.
    await this.checkRateLimit('resend-verification', email, 3);

    const user = await this.usersService.findByEmail(email);

    // If already verified or user not found, don't reveal info
    if (!user || user.isVerified) {
      return { message: 'If this email is unverified, a new code has been sent' };
    }

    // Generate new code
    const code = randomInt(100000, 999999).toString();
    const codeHash = await bcrypt.hash(code, 12);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    // Update user
    await this.usersService.updateEmailVerification(user.id, {
      emailVerificationCode: codeHash,
      emailVerificationExpiresAt: expiresAt,
    });

    // Send email
    await this.mailService.sendMail(
      email,
      'Your email verification code — AI Budget',
      `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 40px 20px;">
          <h2 style="color: #1a1a1a; margin-bottom: 24px;">AI Budget Verification</h2>
          <p style="color: #333; font-size: 16px; margin-bottom: 8px;">Your verification code:</p>
          <div style="background: #f5f5f5; border-radius: 12px; padding: 24px; text-align: center; margin: 16px 0;">
              <span style="font-family: 'SF Mono', Monaco, 'Courier New', monospace; font-size: 36px; font-weight: bold; letter-spacing: 8px; color: #1a1a1a;">${code}</span>
          </div>
          <p style="color: #666; font-size: 14px;">This code expires in 24 hours.</p>
      </div>
      `,
    );

    return { message: 'If this email is unverified, a new code has been sent' };
  }

  async changeEmailRequest(userId: string, dto: ChangeEmailRequestDto) {
    await this.checkRateLimit('email-change-request', userId, 3);

    const user = await this.usersService.findById(userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedException('User not found');
    }

    if (!user.passwordHash) {
      throw new BadRequestException('This account uses Google sign-in and has no password to verify');
    }

    const isPasswordValid = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!isPasswordValid) {
      throw new BadRequestException('Current password is incorrect');
    }

    const normalizedEmail = dto.newEmail.toLowerCase();
    if (normalizedEmail === user.email.toLowerCase()) {
      throw new BadRequestException('New email must be different from current email');
    }

    const existing = await this.usersService.findByEmail(normalizedEmail);
    if (existing) {
      throw new ConflictException('This email is already registered');
    }

    const code = randomInt(100000, 999999).toString();
    const codeHash = await bcrypt.hash(code, 12);
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

    await this.usersService.updateEmailChange(user.id, {
      emailChangePending: normalizedEmail,
      emailChangeCode: codeHash,
      emailChangeExpiresAt: expiresAt,
    });

    await this.mailService.sendMail(
      normalizedEmail,
      'Confirm your new email address — AI Budget',
      `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 40px 20px;">
          <h2 style="color: #1a1a1a; margin-bottom: 24px;">AI Budget</h2>
          <p style="color: #333; font-size: 16px; margin-bottom: 8px;">Your email change verification code:</p>
          <div style="background: #f5f5f5; border-radius: 12px; padding: 24px; text-align: center; margin: 16px 0;">
              <span style="font-family: 'SF Mono', Monaco, 'Courier New', monospace; font-size: 36px; font-weight: bold; letter-spacing: 8px; color: #1a1a1a;">${code}</span>
          </div>
          <p style="color: #666; font-size: 14px;">This code expires in 30 minutes.</p>
          <p style="color: #999; font-size: 12px; margin-top: 32px;">If you didn't request this, you can safely ignore this email.</p>
      </div>
      `,
    );

    return { message: 'Verification code sent to new email address' };
  }

  async changeEmailConfirm(userId: string, dto: ChangeEmailConfirmDto) {
    await this.checkRateLimit('email-change-verify', userId, 5);

    const user = await this.usersService.findById(userId);
    if (!user || !user.isActive || !user.emailChangePending || !user.emailChangeCode || !user.emailChangeExpiresAt) {
      throw new BadRequestException('No pending email change or code expired');
    }

    if (new Date() > user.emailChangeExpiresAt) {
      throw new BadRequestException('Verification code has expired');
    }

    const isCodeValid = await bcrypt.compare(dto.code, user.emailChangeCode);
    if (!isCodeValid) {
      throw new BadRequestException('Invalid verification code');
    }

    const newEmail = user.emailChangePending;
    const updated = await this.usersService.updateEmailChange(user.id, {
      email: newEmail,
      emailChangePending: null,
      emailChangeCode: null,
      emailChangeExpiresAt: null,
    });

    // The change bumped tokenVersion: this device gets fresh tokens, every other session ends.
    const tokens = await this.generateTokens(user.id, newEmail, updated.tokenVersion);
    return {
      message: 'Email changed successfully',
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  /**
   * A new password from Settings: ends every other session and returns a fresh pair for this device.
   * Wrong input answers 400, not 401 — the clients read 401 as an expired session.
   */
  async changePassword(userId: string, dto: ChangePasswordDto) {
    // Fails CLOSED: with a stolen session this route is a password oracle.
    await this.checkRateLimit('change-password', userId, 5);

    const user = await this.usersService.findById(userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedException();
    }
    if (!user.passwordHash) {
      throw new BadRequestException({ message: 'This account has no password', code: 'CHANGE_PASSWORD_NO_PASSWORD' });
    }
    if (!(await bcrypt.compare(dto.currentPassword, user.passwordHash))) {
      throw new BadRequestException({ message: 'Current password is incorrect', code: 'CHANGE_PASSWORD_WRONG' });
    }
    if (dto.newPassword === dto.currentPassword) {
      throw new BadRequestException({
        message: 'New password must be different from the current one',
        code: 'CHANGE_PASSWORD_SAME',
      });
    }
    // Last, so a mistyped password never spends a recovery code.
    if (await this.twoFactor.isEnabled(user.id)) {
      if (!dto.code) {
        throw new BadRequestException({ message: 'Two-factor code required', code: 'CHANGE_PASSWORD_CODE_REQUIRED' });
      }
      await this.twoFactor.consumeCode(user.id, dto.code);
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 12);
    const updated = await this.usersService.setPasswordAndRevoke(user.id, passwordHash);
    const tokens = await this.generateTokens(user.id, user.email, updated.tokenVersion);

    const copy = passwordChangedEmailCopy(user.language);
    void this.mailService
      .sendAccountNoticeEmail({ to: user.email, ...copy })
      .catch(logFireAndForget(this.logger, 'AuthService.changePassword.mail'));

    return tokens;
  }

  /**
   * "Sign out of all other devices": bumps `tokenVersion`, so every token issued before (access and
   * refresh, on every device) is rejected, and returns a fresh pair at the new version for the
   * calling device. OAuth connected-app tokens and bot links are separate and untouched.
   */
  async logoutAll(userId: string) {
    // Fail CLOSED: an uncounted bump would let a stolen token keep logging the owner out.
    await this.checkRateLimit('logout-all', userId, 5);
    const user = await this.usersService.findById(userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedException();
    }
    const updated = await this.usersService.bumpTokenVersion(user.id);
    const tokens = await this.generateTokens(user.id, user.email, updated.tokenVersion);
    return {
      message: 'Signed out of all other devices',
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  /**
   * `tv` is the user's `tokenVersion` (ABA-809). JwtStrategy and refreshToken reject a
   * token whose `tv` differs from the row's, so bumping the column revokes every token
   * issued before. A token from before ABA-809 has no `tv` and reads as 0 — the column's
   * default — so existing sessions survive the deploy.
   */
  private async generateTokens(userId: string, email: string, tokenVersion = 0) {
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(
        { sub: userId, email, tv: tokenVersion },
        {
          secret: this.configService.get<string>('JWT_SECRET'),
          expiresIn: this.configService.get<string>('JWT_EXPIRES_IN', '7d'),
        },
      ),
      this.jwtService.signAsync(
        { sub: userId, email, tv: tokenVersion },
        {
          secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
          expiresIn: '30d',
        },
      ),
    ]);

    return { accessToken, refreshToken };
  }
}
