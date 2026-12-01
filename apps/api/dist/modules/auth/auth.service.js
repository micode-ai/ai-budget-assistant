"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var AuthService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = exports.LOGIN_ATTEMPTS_PER_IP = exports.LOGIN_ATTEMPTS_PER_EMAIL = void 0;
const common_1 = require("@nestjs/common");
const jwt_1 = require("@nestjs/jwt");
const config_1 = require("@nestjs/config");
const bcrypt = require("bcrypt");
const crypto_1 = require("crypto");
const dns_1 = require("dns");
const mail_service_1 = require("../mail/mail.service");
const users_service_1 = require("../users/users.service");
const accounts_service_1 = require("../accounts/accounts.service");
const telegram_service_1 = require("../telegram/telegram.service");
const admin_gateway_1 = require("../admin/admin.gateway");
const referrals_service_1 = require("../referrals/referrals.service");
const google_token_verifier_1 = require("./google-token-verifier");
const cache_service_1 = require("../../common/cache/cache.service");
const token_version_util_1 = require("./token-version.util");
const AUTH_RATE_WINDOW_MS = 15 * 60 * 1000;
exports.LOGIN_ATTEMPTS_PER_EMAIL = 10;
exports.LOGIN_ATTEMPTS_PER_IP = 50;
let AuthService = AuthService_1 = class AuthService {
    constructor(usersService, accountsService, telegramService, mailService, jwtService, configService, adminGateway, referralsService, googleVerifier, cache) {
        this.usersService = usersService;
        this.accountsService = accountsService;
        this.telegramService = telegramService;
        this.mailService = mailService;
        this.jwtService = jwtService;
        this.configService = configService;
        this.adminGateway = adminGateway;
        this.referralsService = referralsService;
        this.googleVerifier = googleVerifier;
        this.cache = cache;
        this.logger = new common_1.Logger(AuthService_1.name);
    }
    async checkRateLimit(bucket, key, maxAttempts, failOpen = false) {
        let attempts;
        try {
            attempts = await this.cache.incrementWindow(`auth:rl:${bucket}:${key.toLowerCase()}`, AUTH_RATE_WINDOW_MS);
        }
        catch (err) {
            if (failOpen) {
                this.logger.warn(`auth rate limit ${bucket} unavailable, allowing: ${err.message}`);
                return;
            }
            throw new common_1.HttpException('Too many attempts. Please try again later.', common_1.HttpStatus.TOO_MANY_REQUESTS);
        }
        if (attempts > maxAttempts) {
            throw new common_1.HttpException('Too many attempts. Please try again later.', common_1.HttpStatus.TOO_MANY_REQUESTS);
        }
    }
    async register(dto) {
        const existingUser = await this.usersService.findByEmail(dto.email);
        if (existingUser) {
            throw new common_1.ConflictException('User with this email already exists');
        }
        const domain = dto.email.split('@')[1];
        try {
            const mx = await dns_1.promises.resolveMx(domain);
            if (!mx || mx.length === 0) {
                throw new common_1.BadRequestException('Email domain does not exist or cannot receive emails');
            }
        }
        catch {
            throw new common_1.BadRequestException('Invalid email domain or mail server not found');
        }
        const passwordHash = await bcrypt.hash(dto.password, 12);
        const verificationCode = (0, crypto_1.randomInt)(100000, 999999).toString();
        const verificationCodeHash = await bcrypt.hash(verificationCode, 12);
        const verificationExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
        const user = await this.usersService.create({
            email: dto.email,
            passwordHash,
            name: dto.name,
            currencyCode: dto.currencyCode,
            timezone: dto.timezone,
            emailVerificationCode: verificationCodeHash,
            emailVerificationExpiresAt: verificationExpiresAt,
            acquisitionSource: dto.acquisition?.src,
            acquisitionLocation: dto.acquisition?.loc,
            acquisitionLanguage: dto.acquisition?.lang,
            acquisitionPlan: dto.acquisition?.plan,
            acquisitionReferrerRaw: dto.acquisition?.referrerRaw,
        });
        await this.mailService.sendVerificationEmail(user.email, verificationCode);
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
        const defaultAccount = await this.accountsService.createDefaultAccount(user.id, dto.currencyCode || 'USD', dto.language || 'en');
        const tokens = await this.generateTokens(user.id, user.email, user.tokenVersion);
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
    async login(dto, ip) {
        await this.checkRateLimit('login-email', dto.email, exports.LOGIN_ATTEMPTS_PER_EMAIL, true);
        if (ip)
            await this.checkRateLimit('login-ip', ip, exports.LOGIN_ATTEMPTS_PER_IP, true);
        const user = await this.usersService.findByEmail(dto.email);
        if (!user) {
            throw new common_1.UnauthorizedException('Invalid credentials');
        }
        if (!user.passwordHash) {
            throw new common_1.UnauthorizedException('Use Google sign-in for this account');
        }
        const isPasswordValid = await bcrypt.compare(dto.password, user.passwordHash);
        if (!isPasswordValid) {
            throw new common_1.UnauthorizedException('Invalid credentials');
        }
        if (!user.isVerified) {
            const accounts = await this.accountsService.findAllForUser(user.id);
            const defaultAccount = accounts.find(a => a.type === 'personal') || accounts[0];
            return {
                accessToken: '',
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
            throw new common_1.UnauthorizedException('Account is deactivated');
        }
        this.usersService.updateLastSync(user.id).catch(() => null);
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
    async googleLogin(dto) {
        const payload = await this.googleVerifier.verify(dto.idToken);
        if (!payload.email || payload.email_verified !== true) {
            throw new common_1.UnauthorizedException('Google account email is not verified');
        }
        const email = payload.email.toLowerCase();
        const googleId = payload.sub;
        const name = payload.name || email.split('@')[0];
        let user = await this.usersService.findByGoogleId(googleId);
        if (!user) {
            const byEmail = await this.usersService.findByEmail(email);
            if (byEmail) {
                if (!byEmail.isActive) {
                    throw new common_1.UnauthorizedException('Account is deactivated');
                }
                user = byEmail.isVerified
                    ? await this.usersService.update(byEmail.id, { googleId })
                    : await this.usersService.claimUnverifiedForGoogle(byEmail.id, googleId);
            }
        }
        let createdAccountId;
        if (!user) {
            user = await this.usersService.create({
                email,
                name,
                googleId,
                isVerified: true,
                currencyCode: dto.currencyCode,
                language: dto.language,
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
            const defaultAccount = await this.accountsService.createDefaultAccount(user.id, dto.currencyCode || 'USD', dto.language || 'en');
            createdAccountId = defaultAccount.id;
        }
        if (!user.isActive) {
            throw new common_1.UnauthorizedException('Account is deactivated');
        }
        this.usersService.updateLastSync(user.id).catch(() => null);
        return this.buildAuthResponse(user, createdAccountId);
    }
    async buildAuthResponse(user, overrideDefaultAccountId) {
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
    async refreshToken(refreshToken) {
        try {
            const payload = this.jwtService.verify(refreshToken, {
                secret: this.configService.get('JWT_REFRESH_SECRET'),
            });
            const user = await this.usersService.findById(payload.sub);
            if (!user || !user.isActive || !(0, token_version_util_1.tokenVersionMatches)(payload, user)) {
                throw new common_1.UnauthorizedException('Invalid refresh token');
            }
            this.usersService.updateLastSync(user.id).catch(() => null);
            const tokens = await this.generateTokens(user.id, user.email, user.tokenVersion);
            return {
                accessToken: tokens.accessToken,
                refreshToken: tokens.refreshToken,
            };
        }
        catch {
            throw new common_1.UnauthorizedException('Invalid refresh token');
        }
    }
    async forgotPassword(email) {
        await this.checkRateLimit('reset-request', email, 3);
        const user = await this.usersService.findByEmail(email);
        if (!user || !user.isActive) {
            return { message: 'If this email is registered, a reset code has been sent' };
        }
        const code = (0, crypto_1.randomInt)(100000, 999999).toString();
        const codeHash = await bcrypt.hash(code, 12);
        const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
        await this.usersService.updatePasswordReset(user.id, {
            passwordResetCode: codeHash,
            passwordResetExpiresAt: expiresAt,
        });
        await this.mailService.sendMail(email, 'Your password reset code — AI Budget', `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 40px 20px;">
          <h2 style="color: #1a1a1a; margin-bottom: 24px;">AI Budget</h2>
          <p style="color: #333; font-size: 16px; margin-bottom: 8px;">Your password reset code:</p>
          <div style="background: #f5f5f5; border-radius: 12px; padding: 24px; text-align: center; margin: 16px 0;">
              <span style="font-family: 'SF Mono', Monaco, 'Courier New', monospace; font-size: 36px; font-weight: bold; letter-spacing: 8px; color: #1a1a1a;">${code}</span>
          </div>
          <p style="color: #666; font-size: 14px;">This code expires in 30 minutes.</p>
          <p style="color: #999; font-size: 12px; margin-top: 32px;">If you didn't request this, you can safely ignore this email.</p>
      </div>
      `);
        return { message: 'If this email is registered, a reset code has been sent' };
    }
    async resetPassword(email, code, newPassword) {
        const user = await this.usersService.findByEmail(email);
        if (!user || !user.isActive || !user.passwordResetCode || !user.passwordResetExpiresAt) {
            throw new common_1.BadRequestException('Invalid or expired code');
        }
        if (new Date() > user.passwordResetExpiresAt) {
            throw new common_1.BadRequestException('Invalid or expired code');
        }
        await this.checkRateLimit('reset-verify', email, 5);
        const isCodeValid = await bcrypt.compare(code, user.passwordResetCode);
        if (!isCodeValid) {
            throw new common_1.BadRequestException('Invalid or expired code');
        }
        const passwordHash = await bcrypt.hash(newPassword, 12);
        await this.usersService.updatePasswordReset(user.id, {
            passwordHash,
            passwordResetCode: null,
            passwordResetExpiresAt: null,
        });
        return { message: 'Password reset successfully' };
    }
    async verifyEmail(email, code) {
        await this.checkRateLimit('verify-email', email, 10);
        const user = await this.usersService.findByEmail(email);
        if (!user || user.isVerified || !user.emailVerificationCode || !user.emailVerificationExpiresAt) {
            throw new common_1.BadRequestException('Invalid or expired verification code');
        }
        if (new Date() > user.emailVerificationExpiresAt) {
            throw new common_1.BadRequestException('Verification code has expired');
        }
        const isCodeValid = await bcrypt.compare(code, user.emailVerificationCode);
        if (!isCodeValid) {
            throw new common_1.BadRequestException('Invalid verification code');
        }
        await this.usersService.updateEmailVerification(user.id, {
            isVerified: true,
            emailVerificationCode: null,
            emailVerificationExpiresAt: null,
        });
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
    async resendVerificationEmail(email) {
        const user = await this.usersService.findByEmail(email);
        if (!user || user.isVerified) {
            return { message: 'If this email is unverified, a new code has been sent' };
        }
        await this.checkRateLimit('resend-verification', email, 3);
        const code = (0, crypto_1.randomInt)(100000, 999999).toString();
        const codeHash = await bcrypt.hash(code, 12);
        const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
        await this.usersService.updateEmailVerification(user.id, {
            emailVerificationCode: codeHash,
            emailVerificationExpiresAt: expiresAt,
        });
        await this.mailService.sendMail(email, 'Your email verification code — AI Budget', `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 40px 20px;">
          <h2 style="color: #1a1a1a; margin-bottom: 24px;">AI Budget Verification</h2>
          <p style="color: #333; font-size: 16px; margin-bottom: 8px;">Your verification code:</p>
          <div style="background: #f5f5f5; border-radius: 12px; padding: 24px; text-align: center; margin: 16px 0;">
              <span style="font-family: 'SF Mono', Monaco, 'Courier New', monospace; font-size: 36px; font-weight: bold; letter-spacing: 8px; color: #1a1a1a;">${code}</span>
          </div>
          <p style="color: #666; font-size: 14px;">This code expires in 24 hours.</p>
      </div>
      `);
        return { message: 'If this email is unverified, a new code has been sent' };
    }
    async changeEmailRequest(userId, dto) {
        await this.checkRateLimit('email-change-request', userId, 3);
        const user = await this.usersService.findById(userId);
        if (!user || !user.isActive) {
            throw new common_1.UnauthorizedException('User not found');
        }
        if (!user.passwordHash) {
            throw new common_1.BadRequestException('This account uses Google sign-in and has no password to verify');
        }
        const isPasswordValid = await bcrypt.compare(dto.currentPassword, user.passwordHash);
        if (!isPasswordValid) {
            throw new common_1.BadRequestException('Current password is incorrect');
        }
        const normalizedEmail = dto.newEmail.toLowerCase();
        if (normalizedEmail === user.email.toLowerCase()) {
            throw new common_1.BadRequestException('New email must be different from current email');
        }
        const existing = await this.usersService.findByEmail(normalizedEmail);
        if (existing) {
            throw new common_1.ConflictException('This email is already registered');
        }
        const code = (0, crypto_1.randomInt)(100000, 999999).toString();
        const codeHash = await bcrypt.hash(code, 12);
        const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
        await this.usersService.updateEmailChange(user.id, {
            emailChangePending: normalizedEmail,
            emailChangeCode: codeHash,
            emailChangeExpiresAt: expiresAt,
        });
        await this.mailService.sendMail(normalizedEmail, 'Confirm your new email address — AI Budget', `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 40px 20px;">
          <h2 style="color: #1a1a1a; margin-bottom: 24px;">AI Budget</h2>
          <p style="color: #333; font-size: 16px; margin-bottom: 8px;">Your email change verification code:</p>
          <div style="background: #f5f5f5; border-radius: 12px; padding: 24px; text-align: center; margin: 16px 0;">
              <span style="font-family: 'SF Mono', Monaco, 'Courier New', monospace; font-size: 36px; font-weight: bold; letter-spacing: 8px; color: #1a1a1a;">${code}</span>
          </div>
          <p style="color: #666; font-size: 14px;">This code expires in 30 minutes.</p>
          <p style="color: #999; font-size: 12px; margin-top: 32px;">If you didn't request this, you can safely ignore this email.</p>
      </div>
      `);
        return { message: 'Verification code sent to new email address' };
    }
    async changeEmailConfirm(userId, dto) {
        await this.checkRateLimit('email-change-verify', userId, 5);
        const user = await this.usersService.findById(userId);
        if (!user || !user.isActive || !user.emailChangePending || !user.emailChangeCode || !user.emailChangeExpiresAt) {
            throw new common_1.BadRequestException('No pending email change or code expired');
        }
        if (new Date() > user.emailChangeExpiresAt) {
            throw new common_1.BadRequestException('Verification code has expired');
        }
        const isCodeValid = await bcrypt.compare(dto.code, user.emailChangeCode);
        if (!isCodeValid) {
            throw new common_1.BadRequestException('Invalid verification code');
        }
        const newEmail = user.emailChangePending;
        const updated = await this.usersService.updateEmailChange(user.id, {
            email: newEmail,
            emailChangePending: null,
            emailChangeCode: null,
            emailChangeExpiresAt: null,
        });
        const tokens = await this.generateTokens(user.id, newEmail, updated.tokenVersion);
        return {
            message: 'Email changed successfully',
            accessToken: tokens.accessToken,
            refreshToken: tokens.refreshToken,
        };
    }
    async generateTokens(userId, email, tokenVersion = 0) {
        const [accessToken, refreshToken] = await Promise.all([
            this.jwtService.signAsync({ sub: userId, email, tv: tokenVersion }, {
                secret: this.configService.get('JWT_SECRET'),
                expiresIn: this.configService.get('JWT_EXPIRES_IN', '7d'),
            }),
            this.jwtService.signAsync({ sub: userId, email, tv: tokenVersion }, {
                secret: this.configService.get('JWT_REFRESH_SECRET'),
                expiresIn: '30d',
            }),
        ]);
        return { accessToken, refreshToken };
    }
};
exports.AuthService = AuthService;
exports.AuthService = AuthService = AuthService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(6, (0, common_1.Inject)((0, common_1.forwardRef)(() => admin_gateway_1.AdminGateway))),
    __metadata("design:paramtypes", [users_service_1.UsersService,
        accounts_service_1.AccountsService,
        telegram_service_1.TelegramService,
        mail_service_1.MailService,
        jwt_1.JwtService,
        config_1.ConfigService,
        admin_gateway_1.AdminGateway,
        referrals_service_1.ReferralsService,
        google_token_verifier_1.GoogleTokenVerifier,
        cache_service_1.CacheService])
], AuthService);
//# sourceMappingURL=auth.service.js.map