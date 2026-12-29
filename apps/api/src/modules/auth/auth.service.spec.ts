import { HttpException, BadRequestException, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import * as bcrypt from 'bcrypt';
import { promises as dnsPromises } from 'dns';

// Critical auth paths: password reset code flow and rate limiting.
// The limits live in Redis (ABA-808); each service gets its own in-memory fake
// of `incrementWindow`, so a fresh service starts with clean counters.

/** An in-memory stand-in for CacheService.incrementWindow (fixed window ignored). */
export function makeFakeCache() {
  const counts = new Map<string, number>();
  return {
    counts,
    incrementWindow: jest.fn(async (key: string) => {
      const n = (counts.get(key) ?? 0) + 1;
      counts.set(key, n);
      return n;
    }),
  };
}

function makeService() {
  const usersService: any = {
    findByEmail: jest.fn(),
    findByGoogleId: jest.fn(),
    findById: jest.fn(),
    updatePasswordReset: jest.fn().mockResolvedValue(undefined),
    updateEmailVerification: jest.fn().mockResolvedValue(undefined),
    updateEmailChange: jest.fn().mockResolvedValue(undefined),
    updateLastSync: jest.fn().mockResolvedValue(undefined),
    bumpTokenVersion: jest.fn(),
    setPasswordAndRevoke: jest.fn().mockResolvedValue({ tokenVersion: 4 }),
    update: jest.fn(),
    claimUnverifiedForGoogle: jest.fn(),
    create: jest.fn(),
  };
  const accountsService: any = {
    createDefaultAccount: jest.fn(),
    findAllForUser: jest.fn().mockResolvedValue([]),
  };
  const telegramService: any = {
    notifyNewUser: jest.fn(),
  };
  const mailService: any = {
    sendMail: jest.fn().mockResolvedValue(undefined),
    sendVerificationEmail: jest.fn().mockResolvedValue(undefined),
    sendAccountNoticeEmail: jest.fn().mockResolvedValue(true),
  };
  const jwtService: any = {
    signAsync: jest.fn().mockResolvedValue('jwt-token'),
    verify: jest.fn(),
  };
  const configService: any = {
    get: jest.fn((key: string, def?: string) => def ?? 'secret'),
  };
  const adminGateway: any = {
    emitNewUser: jest.fn(),
  };
  const referralsService: any = {
    applyReferralCode: jest.fn().mockResolvedValue(undefined),
  };

  const googleVerifier: any = {
    verify: jest.fn(),
  };

  const cache = makeFakeCache();

  const twoFactor: any = {
    isEnabled: jest.fn().mockResolvedValue(false),
    consumeCode: jest.fn(),
    remove: jest.fn(),
    status: jest.fn().mockResolvedValue({ recoveryCodesLeft: 9 }),
    enable: jest.fn().mockResolvedValue({ recoveryCodes: ['x'] }),
    clearCodeAttempts: jest.fn(),
  };

  const service = new AuthService(
    usersService,
    accountsService,
    telegramService,
    mailService,
    jwtService,
    configService,
    adminGateway,
    referralsService,
    googleVerifier,
    cache as any,
    twoFactor,
  );

  return { service, usersService, accountsService, mailService, jwtService, googleVerifier, cache, twoFactor };
}

describe('AuthService — forgotPassword', () => {
  it('returns a non-enumerable success message when user is not found (anti-enumeration)', async () => {
    const { service, usersService } = makeService();
    usersService.findByEmail.mockResolvedValue(null);

    const result = await service.forgotPassword('nobody@example.com');

    expect(result.message).toBe('If this email is registered, a reset code has been sent');
    // Should NOT have sent any email
  });

  it('sends reset email when user exists and is active', async () => {
    const { service, usersService, mailService } = makeService();
    usersService.findByEmail.mockResolvedValue({
      id: 'u1',
      email: 'user@example.com',
      isActive: true,
    });

    await service.forgotPassword('user@example.com');

    expect(mailService.sendMail).toHaveBeenCalledWith(
      'user@example.com',
      expect.stringContaining('password reset'),
      expect.any(String),
    );
  });

  it('enforces rate limit: throws 429 after 3 attempts within the window', async () => {
    const { service, usersService } = makeService();
    usersService.findByEmail.mockResolvedValue(null);

    const email = 'ratelimit@example.com';
    await service.forgotPassword(email);
    await service.forgotPassword(email);
    await service.forgotPassword(email);

    await expect(service.forgotPassword(email)).rejects.toThrow(HttpException);
  });

  it('does not throw on the first 3 calls within the window', async () => {
    const { service, usersService } = makeService();
    usersService.findByEmail.mockResolvedValue(null);

    const email = 'ok@example.com';
    await expect(service.forgotPassword(email)).resolves.not.toThrow();
    await expect(service.forgotPassword(email)).resolves.not.toThrow();
    await expect(service.forgotPassword(email)).resolves.not.toThrow();
  });
});

describe('AuthService — resetPassword', () => {
  it('throws BadRequestException when user is not found', async () => {
    const { service, usersService } = makeService();
    usersService.findByEmail.mockResolvedValue(null);

    await expect(service.resetPassword('nobody@example.com', '123456', 'new')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('throws BadRequestException when reset code is missing', async () => {
    const { service, usersService } = makeService();
    usersService.findByEmail.mockResolvedValue({
      id: 'u1',
      isActive: true,
      passwordResetCode: null,
      passwordResetExpiresAt: null,
    });

    await expect(service.resetPassword('u@example.com', '123456', 'new')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('throws BadRequestException when reset code is expired', async () => {
    const { service, usersService } = makeService();
    usersService.findByEmail.mockResolvedValue({
      id: 'u1',
      isActive: true,
      passwordResetCode: 'hash',
      passwordResetExpiresAt: new Date(Date.now() - 1000), // already expired
    });

    await expect(service.resetPassword('u@example.com', '123456', 'new')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('throws BadRequestException when code hash does not match', async () => {
    const { service, usersService } = makeService();
    usersService.findByEmail.mockResolvedValue({
      id: 'u1',
      isActive: true,
      passwordResetCode: 'stored-hash',
      passwordResetExpiresAt: new Date(Date.now() + 60_000),
    });
    jest.spyOn(bcrypt, 'compare').mockResolvedValueOnce(false as never);

    await expect(service.resetPassword('u@example.com', 'wrong', 'new')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('updates the password and clears the code when everything is valid', async () => {
    const { service, usersService } = makeService();
    usersService.findByEmail.mockResolvedValue({
      id: 'u1',
      isActive: true,
      passwordResetCode: 'stored-hash',
      passwordResetExpiresAt: new Date(Date.now() + 60_000),
    });
    jest.spyOn(bcrypt, 'compare').mockResolvedValueOnce(true as never);
    jest.spyOn(bcrypt, 'hash').mockResolvedValueOnce('new-hash' as never);

    const result = await service.resetPassword('u@example.com', '123456', 'newPass1!');

    expect(result.message).toBe('Password reset successfully');
    expect(usersService.updatePasswordReset).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({
        passwordHash: 'new-hash',
        passwordResetCode: null,
        passwordResetExpiresAt: null,
      }),
    );
  });
});

describe('AuthService — login', () => {
  it('throws UnauthorizedException when user is not found', async () => {
    const { service, usersService } = makeService();
    usersService.findByEmail.mockResolvedValue(null);

    await expect(service.login({ email: 'x@x.com', password: 'pw' })).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('throws UnauthorizedException when password is wrong', async () => {
    const { service, usersService } = makeService();
    usersService.findByEmail.mockResolvedValue({
      id: 'u1',
      isActive: true,
      isVerified: true,
      passwordHash: 'hash',
    });
    jest.spyOn(bcrypt, 'compare').mockResolvedValueOnce(false as never);

    await expect(service.login({ email: 'u@x.com', password: 'wrong' })).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('throws UnauthorizedException when account is deactivated', async () => {
    const { service, usersService } = makeService();
    usersService.findByEmail.mockResolvedValue({
      id: 'u1',
      isActive: false,
      isVerified: true,
      passwordHash: 'hash',
    });
    jest.spyOn(bcrypt, 'compare').mockResolvedValueOnce(true as never);

    await expect(service.login({ email: 'u@x.com', password: 'pw' })).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('returns empty tokens for an unverified user so the app can redirect to verification', async () => {
    const { service, usersService } = makeService();
    usersService.findByEmail.mockResolvedValue({
      id: 'u1',
      email: 'u@x.com',
      name: 'User',
      isActive: true,
      isVerified: false,
      passwordHash: 'hash',
      currencyCode: 'USD',
    });
    jest.spyOn(bcrypt, 'compare').mockResolvedValueOnce(true as never);

    const result = await service.login({ email: 'u@x.com', password: 'pw' });

    expect(result.accessToken).toBe('');
    expect(result.refreshToken).toBe('');
    expect(result.user!.isVerified).toBe(false);
  });

  it('returns valid tokens for an active verified user', async () => {
    const { service, usersService, jwtService } = makeService();
    usersService.findByEmail.mockResolvedValue({
      id: 'u1',
      email: 'u@x.com',
      name: 'User',
      isActive: true,
      isVerified: true,
      passwordHash: 'hash',
      currencyCode: 'USD',
      defaultAccountId: 'acc-1',
    });
    jest.spyOn(bcrypt, 'compare').mockResolvedValueOnce(true as never);

    const result = await service.login({ email: 'u@x.com', password: 'pw' });

    expect(result.accessToken).toBeTruthy();
    expect(jwtService.signAsync).toHaveBeenCalled();
  });
});

describe('AuthService — googleLogin', () => {
  const goodPayload = {
    sub: 'google-123',
    email: 'User@Example.com',
    email_verified: true,
    name: 'Google User',
  };

  it('rejects a token whose email is not verified', async () => {
    const { service, googleVerifier } = makeService();
    googleVerifier.verify.mockResolvedValue({ ...goodPayload, email_verified: false });

    await expect(service.googleLogin({ idToken: 'tok' })).rejects.toThrow(UnauthorizedException);
  });

  it('signs in an existing user matched by googleId', async () => {
    const { service, usersService, jwtService, googleVerifier } = makeService();
    googleVerifier.verify.mockResolvedValue(goodPayload);
    usersService.findByGoogleId.mockResolvedValue({
      id: 'u1', email: 'user@example.com', name: 'Google User',
      isActive: true, isVerified: true, currencyCode: 'USD', defaultAccountId: 'acc-1',
    });

    const result = await service.googleLogin({ idToken: 'tok' });

    expect(result.accessToken).toBeTruthy();
    expect(jwtService.signAsync).toHaveBeenCalled();
    expect(usersService.create).not.toHaveBeenCalled();
  });

  it('auto-links an existing password user matched by email', async () => {
    const { service, usersService, googleVerifier } = makeService();
    googleVerifier.verify.mockResolvedValue(goodPayload);
    usersService.findByGoogleId.mockResolvedValue(null);
    usersService.findByEmail.mockResolvedValue({
      id: 'u2', email: 'user@example.com', name: 'Existing', isActive: true, isVerified: true, currencyCode: 'USD',
    });
    usersService.update.mockResolvedValue({
      id: 'u2', email: 'user@example.com', name: 'Existing', isActive: true, isVerified: true, currencyCode: 'USD', defaultAccountId: 'acc-2',
    });

    const result = await service.googleLogin({ idToken: 'tok' });

    expect(usersService.update).toHaveBeenCalledWith('u2', expect.objectContaining({ googleId: 'google-123' }));
    expect(usersService.create).not.toHaveBeenCalled();
    expect(result.user.id).toBe('u2');
  });

  it('creates a new verified user with defaults when no match exists', async () => {
    const { service, usersService, accountsService, googleVerifier } = makeService();
    googleVerifier.verify.mockResolvedValue(goodPayload);
    usersService.findByGoogleId.mockResolvedValue(null);
    usersService.findByEmail.mockResolvedValue(null);
    usersService.create.mockResolvedValue({
      id: 'u3', email: 'user@example.com', name: 'Google User', isActive: true, isVerified: true, currencyCode: 'USD',
    });
    accountsService.createDefaultAccount.mockResolvedValue({ id: 'acc-3' });

    const result = await service.googleLogin({ idToken: 'tok', language: 'pl' });

    expect(usersService.create).toHaveBeenCalledWith(expect.objectContaining({
      email: 'user@example.com',
      googleId: 'google-123',
      isVerified: true,
    }));
    expect(accountsService.createDefaultAccount).toHaveBeenCalled();
    expect(result.accessToken).toBeTruthy();
    expect(result.user.defaultAccountId).toBe('acc-3');
  });

  it('claims an auto-linked unverified user as verified, dropping its unproven password (ABA-808)', async () => {
    const { service, usersService, googleVerifier } = makeService();
    googleVerifier.verify.mockResolvedValue(goodPayload);
    usersService.findByGoogleId.mockResolvedValue(null);
    usersService.findByEmail.mockResolvedValue({
      id: 'u4', email: 'user@example.com', name: 'Existing', isActive: true, isVerified: false, currencyCode: 'USD',
    });
    usersService.claimUnverifiedForGoogle.mockResolvedValue({
      id: 'u4', email: 'user@example.com', name: 'Existing', isActive: true, isVerified: true, currencyCode: 'USD', defaultAccountId: 'acc-4',
    });

    await service.googleLogin({ idToken: 'tok' });

    expect(usersService.claimUnverifiedForGoogle).toHaveBeenCalledWith('u4', 'google-123');
  });

  it('rejects a deactivated account on auto-link and does not link it', async () => {
    const { service, usersService, googleVerifier } = makeService();
    googleVerifier.verify.mockResolvedValue(goodPayload);
    usersService.findByGoogleId.mockResolvedValue(null);
    usersService.findByEmail.mockResolvedValue({
      id: 'u5', email: 'user@example.com', name: 'Deactivated', isActive: false, isVerified: true, currencyCode: 'USD',
    });

    await expect(service.googleLogin({ idToken: 'tok' })).rejects.toThrow(UnauthorizedException);
    expect(usersService.update).not.toHaveBeenCalled();
  });
});

describe('AuthService — login passwordless guard', () => {
  it('directs Google-only accounts to Google sign-in', async () => {
    const { service, usersService } = makeService();
    usersService.findByEmail.mockResolvedValue({
      id: 'u1', email: 'g@x.com', isActive: true, isVerified: true, passwordHash: null,
    });

    await expect(service.login({ email: 'g@x.com', password: 'pw' })).rejects.toThrow(
      'Use Google sign-in for this account',
    );
  });
});

describe('AuthService — changeEmailRequest passwordless guard', () => {
  it('rejects email change for a Google-only account (no password)', async () => {
    const { service, usersService } = makeService();
    usersService.findById.mockResolvedValue({
      id: 'u1', email: 'g@x.com', isActive: true, passwordHash: null,
    });

    await expect(
      service.changeEmailRequest('u1', { newEmail: 'new@x.com', currentPassword: 'x' } as any),
    ).rejects.toThrow(BadRequestException);
  });
});

// Regression guard for a class of bug this codebase has hit before: a user-level
// preference field readable from getProfile but missing from one of the auth
// response `user` blocks — appears after a profile fetch, vanishes after a fresh
// login/register/refresh. Every response `user` block that echoes back user fields
// (register, login x2, googleLogin, verifyEmail) must carry paymentMethod/paymentHandle.
describe('AuthService — auth responses carry paymentMethod/paymentHandle', () => {
  it('register(): included in the response user block', async () => {
    const { service, usersService, accountsService } = makeService();
    usersService.findByEmail.mockResolvedValue(null);
    usersService.create.mockResolvedValue({
      id: 'u1', email: 'new@x.com', name: 'New', isVerified: false, currencyCode: 'USD',
      themeMode: 'system', accentColor: null,
      paymentMethod: 'blik', paymentHandle: '+48 123 456 789',
    });
    accountsService.createDefaultAccount.mockResolvedValue({ id: 'acc-1' });

    // register() calls dnsPromises.resolveMx internally to verify the email domain;
    // stub it so the test doesn't depend on real DNS resolution.
    jest.spyOn(dnsPromises, 'resolveMx').mockResolvedValueOnce([{ exchange: 'mx.x.com', priority: 10 }] as never);

    const result = await service.register({
      email: 'new@x.com', password: 'pw', name: 'New', currencyCode: 'USD',
    } as any);

    expect(result.user.paymentMethod).toBe('blik');
    expect(result.user.paymentHandle).toBe('+48 123 456 789');
  });

  it('login(): unverified-path response includes the fields', async () => {
    const { service, usersService, accountsService } = makeService();
    usersService.findByEmail.mockResolvedValue({
      id: 'u1', email: 'u@x.com', name: 'User', isActive: true, isVerified: false,
      passwordHash: 'hash', currencyCode: 'USD',
      themeMode: 'system', accentColor: null,
      paymentMethod: 'revolut', paymentHandle: '@myhandle',
    });
    jest.spyOn(bcrypt, 'compare').mockResolvedValueOnce(true as never);
    accountsService.findAllForUser.mockResolvedValue([{ id: 'acc-1', type: 'personal' }]);

    const result = await service.login({ email: 'u@x.com', password: 'pw' });

    expect(result.user!.paymentMethod).toBe('revolut');
    expect(result.user!.paymentHandle).toBe('@myhandle');
  });

  it('login(): verified-path response includes the fields', async () => {
    const { service, usersService } = makeService();
    usersService.findByEmail.mockResolvedValue({
      id: 'u1', email: 'u@x.com', name: 'User', isActive: true, isVerified: true,
      passwordHash: 'hash', currencyCode: 'USD', defaultAccountId: 'acc-1',
      themeMode: 'system', accentColor: null,
      paymentMethod: 'paypal', paymentHandle: 'user@paypal.com',
    });
    jest.spyOn(bcrypt, 'compare').mockResolvedValueOnce(true as never);

    const result = await service.login({ email: 'u@x.com', password: 'pw' });

    expect(result.user!.paymentMethod).toBe('paypal');
    expect(result.user!.paymentHandle).toBe('user@paypal.com');
  });

  it('googleLogin(): response includes the fields', async () => {
    const { service, usersService, googleVerifier } = makeService();
    googleVerifier.verify.mockResolvedValue({
      sub: 'google-123', email: 'user@example.com', email_verified: true, name: 'Google User',
    });
    usersService.findByGoogleId.mockResolvedValue({
      id: 'u1', email: 'user@example.com', name: 'Google User',
      isActive: true, isVerified: true, currencyCode: 'USD', defaultAccountId: 'acc-1',
      themeMode: 'system', accentColor: null,
      paymentMethod: 'cash', paymentHandle: null,
    });

    const result = await service.googleLogin({ idToken: 'tok' });

    expect(result.user.paymentMethod).toBe('cash');
    expect(result.user.paymentHandle).toBeNull();
  });

  it('verifyEmail(): response includes the fields', async () => {
    const { service, usersService } = makeService();
    usersService.findByEmail.mockResolvedValue({
      id: 'u1', email: 'u@x.com', name: 'User', isVerified: false,
      emailVerificationCode: 'stored-hash',
      emailVerificationExpiresAt: new Date(Date.now() + 60_000),
      currencyCode: 'USD', defaultAccountId: 'acc-1',
      themeMode: 'system', accentColor: null,
      paymentMethod: 'other', paymentHandle: 'some-handle',
    });
    jest.spyOn(bcrypt, 'compare').mockResolvedValueOnce(true as never);

    const result = await service.verifyEmail('u@x.com', '123456');

    expect(result.user.paymentMethod).toBe('other');
    expect(result.user.paymentHandle).toBe('some-handle');
  });
});

// buildAuthResponse is the session assembly SHARED by googleLogin and the
// restore-credential login — register()/login()/verifyEmail() still assemble
// their response inline, each with its own pre-verification/deactivated-account
// branches that don't fit this shared shape. The restore-credential login (a
// later task) must return exactly what this produces, so googleLogin is
// refactored to delegate to it rather than assembling its own response inline.
// No makeUser helper exists in this file; build the object inline, matching
// the shape the neighbouring googleLogin tests already use.
describe('AuthService — buildAuthResponse', () => {
  it('returns tokens, the user block and the account list', async () => {
    const { service, accountsService } = makeService();
    const user: any = {
      id: 'u1', email: 'a@b.c', name: 'User', isActive: true, isVerified: true,
      currencyCode: 'USD', defaultAccountId: 'acc-1',
      themeMode: 'system', accentColor: null,
      paymentMethod: null, paymentHandle: null,
    };
    accountsService.findAllForUser.mockResolvedValue([{ id: 'acc1' }]);

    const res = await service.buildAuthResponse(user);

    expect(res.accessToken).toEqual(expect.any(String));
    expect(res.refreshToken).toEqual(expect.any(String));
    expect(res.user.id).toBe('u1');
    expect(res.user.isVerified).toBe(true);
    expect(res.accounts).toEqual([{ id: 'acc1' }]);
  });

  it('prefers an explicit default account id over the stored one', async () => {
    const { service, accountsService } = makeService();
    const user: any = {
      id: 'u1', email: 'a@b.c', name: 'User', isActive: true, isVerified: true,
      currencyCode: 'USD', defaultAccountId: null,
      themeMode: 'system', accentColor: null,
      paymentMethod: null, paymentHandle: null,
    };
    accountsService.findAllForUser.mockResolvedValue([]);

    const res = await service.buildAuthResponse(user, 'fresh-acc');

    expect(res.user.defaultAccountId).toBe('fresh-acc');
  });
});

describe('AuthService — refreshToken (sliding session)', () => {
  it('returns a FRESH refresh token alongside the access token', async () => {
    // "do aplikacji ciągle trzeba się logować": the refresh response used to
    // carry only a new access token, so the refresh token stayed pinned to
    // its original 7-day expiry and active users were force-logged-out.
    // Clients already persist `data.refreshToken` when present — the sliding
    // session is what makes that persistence meaningful.
    const { service, usersService, jwtService } = makeService();
    jwtService.verify.mockReturnValue({ sub: 'u1', email: 'a@b.c' });
    usersService.findById.mockResolvedValue({ id: 'u1', email: 'a@b.c', isActive: true });

    const res = await service.refreshToken('old-refresh-token');

    expect(res.accessToken).toBe('jwt-token');
    expect(res.refreshToken).toBe('jwt-token');
    // Verified against the refresh secret, not the access secret.
    expect(jwtService.verify).toHaveBeenCalledWith('old-refresh-token', { secret: 'secret' });
  });

  it('still rejects an invalid refresh token', async () => {
    const { service, jwtService } = makeService();
    jwtService.verify.mockImplementation(() => {
      throw new Error('jwt expired');
    });

    await expect(service.refreshToken('expired')).rejects.toThrow(UnauthorizedException);
  });
});



describe('AuthService — Google auto-link of an unverified account (ABA-808)', () => {
  const googlePayload = { email: 'owner@example.com', email_verified: true, sub: 'g-1', name: 'Owner' };

  it('drops the password someone set before the owner proved the address', async () => {
    const { service, usersService, googleVerifier } = makeService();
    googleVerifier.verify.mockResolvedValue(googlePayload);
    usersService.findByGoogleId.mockResolvedValue(null);
    usersService.findByEmail.mockResolvedValue({ id: 'u9', email: 'owner@example.com', isActive: true, isVerified: false, passwordHash: 'attacker' });
    usersService.claimUnverifiedForGoogle.mockResolvedValue({
      id: 'u9', email: 'owner@example.com', name: 'Owner', isActive: true, isVerified: true, currencyCode: 'USD', defaultAccountId: 'acc-9',
    });
    await service.googleLogin({ idToken: 'tok' });
    expect(usersService.claimUnverifiedForGoogle).toHaveBeenCalledWith('u9', 'g-1');
    expect(usersService.update).not.toHaveBeenCalled();
  });

  it('keeps the password of an account that was already verified', async () => {
    const { service, usersService, googleVerifier } = makeService();
    googleVerifier.verify.mockResolvedValue(googlePayload);
    usersService.findByGoogleId.mockResolvedValue(null);
    usersService.findByEmail.mockResolvedValue({ id: 'u8', email: 'owner@example.com', isActive: true, isVerified: true, passwordHash: 'own' });
    usersService.update.mockResolvedValue({
      id: 'u8', email: 'owner@example.com', name: 'Owner', isActive: true, isVerified: true, currencyCode: 'USD', defaultAccountId: 'acc-8',
    });
    await service.googleLogin({ idToken: 'tok' });
    expect(usersService.update).toHaveBeenCalledWith('u8', { googleId: 'g-1' });
    expect(usersService.claimUnverifiedForGoogle).not.toHaveBeenCalled();
  });
});

describe('AuthService — login rate limit (ABA-808)', () => {
  it('refuses the attempt past the per-e-mail limit, before any password check', async () => {
    const { service, usersService } = makeService();
    usersService.findByEmail.mockResolvedValue(null);
    for (let i = 0; i < 10; i++) {
      await expect(service.login({ email: 'Victim@Example.com', password: 'x' } as any, `10.0.0.${i}`)).rejects.toThrow(UnauthorizedException);
    }
    const err = await service.login({ email: 'victim@example.com', password: 'x' } as any, '10.0.1.1').catch((e) => e);
    expect(err).toBeInstanceOf(HttpException);
    expect((err as HttpException).getStatus()).toBe(429);
    expect(usersService.findByEmail).toHaveBeenCalledTimes(10);
  });

  it('refuses one IP trying many addresses', async () => {
    const { service, usersService } = makeService();
    usersService.findByEmail.mockResolvedValue(null);
    for (let i = 0; i < 50; i++) {
      await service.login({ email: `u${i}@example.com`, password: 'x' } as any, '203.0.113.7').catch(() => undefined);
    }
    const err = await service.login({ email: 'next@example.com', password: 'x' } as any, '203.0.113.7').catch((e) => e);
    expect((err as HttpException).getStatus()).toBe(429);
  });

  it('lets login through when Redis is down (fail open), but not a code check (fail closed)', async () => {
    const { service, usersService, cache } = makeService();
    cache.incrementWindow.mockRejectedValue(new Error('redis down'));
    usersService.findByEmail.mockResolvedValue(null);
    await expect(service.login({ email: 'a@b.c', password: 'x' } as any, '1.2.3.4')).rejects.toThrow(UnauthorizedException);
    const err = await service.verifyEmail('a@b.c', '123456').catch((e) => e);
    expect((err as HttpException).getStatus()).toBe(429);
  });
});

describe('AuthService — logoutAll', () => {
  it('bumps tokenVersion and signs the current device at the NEW version', async () => {
    const { service, usersService, jwtService } = makeService();
    usersService.findById.mockResolvedValue({ id: 'u1', email: 'a@b.c', isActive: true, tokenVersion: 2 });
    usersService.bumpTokenVersion.mockResolvedValue({ id: 'u1', tokenVersion: 3 });

    const res = await service.logoutAll('u1');

    expect(usersService.bumpTokenVersion).toHaveBeenCalledWith('u1');
    expect(jwtService.signAsync).toHaveBeenCalledWith(
      { sub: 'u1', email: 'a@b.c', tv: 3 },
      expect.anything(),
    );
    expect(res.accessToken).toBe('jwt-token');
    expect(res.refreshToken).toBe('jwt-token');
  });

  it('rejects an inactive or missing user without bumping', async () => {
    const { service, usersService } = makeService();
    usersService.findById.mockResolvedValue({ id: 'u1', isActive: false });
    await expect(service.logoutAll('u1')).rejects.toThrow(UnauthorizedException);
    expect(usersService.bumpTokenVersion).not.toHaveBeenCalled();
  });

  it('is rate limited and fails CLOSED when Redis is down', async () => {
    const { service, usersService, cache } = makeService();
    usersService.findById.mockResolvedValue({ id: 'u1', email: 'a@b.c', isActive: true, tokenVersion: 0 });
    usersService.bumpTokenVersion.mockResolvedValue({ id: 'u1', tokenVersion: 1 });
    for (let i = 0; i < 5; i++) await service.logoutAll('u1');
    const limited = await service.logoutAll('u1').catch((e) => e);
    expect((limited as HttpException).getStatus()).toBe(429);

    cache.incrementWindow.mockRejectedValue(new Error('redis down'));
    const closed = await service.logoutAll('u2').catch((e) => e);
    expect((closed as HttpException).getStatus()).toBe(429);
    expect(usersService.bumpTokenVersion).toHaveBeenCalledTimes(5);
  });
});

describe('AuthService — two-factor sign-in', () => {
  const user = {
    id: 'u1',
    email: 'a@b.pl',
    name: 'A',
    passwordHash: bcrypt.hashSync('Secret123', 4),
    isVerified: true,
    isActive: true,
    tokenVersion: 2,
  };

  function enrolled() {
    const ctx = makeService();
    ctx.usersService.findByEmail.mockResolvedValue(user);
    ctx.usersService.findById.mockResolvedValue(user);
    ctx.usersService.bumpTokenVersion.mockResolvedValue({ ...user, tokenVersion: 3 });
    ctx.twoFactor.isEnabled.mockResolvedValue(true);
    ctx.jwtService.verify.mockReturnValue({ sub: 'u1', tv: 2 });
    return ctx;
  }

  it('gives a challenge instead of tokens after the password', async () => {
    const { service, jwtService } = enrolled();
    const result: any = await service.login({ email: user.email, password: 'Secret123' });
    expect(result).toEqual({ twoFactorRequired: true, challengeToken: 'jwt-token' });
    expect(jwtService.signAsync).toHaveBeenCalledTimes(1);
    expect(jwtService.signAsync.mock.calls[0][1].secret).toBe('secret:2fa-challenge');
  });

  it('issues tokens for a valid code without ending other sessions', async () => {
    const { service, twoFactor, usersService } = enrolled();
    twoFactor.consumeCode.mockResolvedValue('totp');
    const result = await service.completeTwoFactorLogin('challenge', '123456');
    expect(result.accessToken).toBe('jwt-token');
    expect(usersService.bumpTokenVersion).not.toHaveBeenCalled();
  });

  it('bumps tokenVersion when a recovery code is used', async () => {
    const { service, twoFactor, usersService, jwtService } = enrolled();
    twoFactor.consumeCode.mockResolvedValue('recovery');
    const result = await service.completeTwoFactorLogin('challenge', 'AAAA-BBBB-CCCC-DDDD');
    expect(result.recoveryCodeUsed).toBe(true);
    expect(usersService.bumpTokenVersion).toHaveBeenCalledWith('u1');
    expect(jwtService.signAsync.mock.calls[0][0].tv).toBe(3);
  });

  it('rejects a challenge issued before a password reset', async () => {
    const { service, jwtService, twoFactor } = enrolled();
    jwtService.verify.mockReturnValue({ sub: 'u1', tv: 1 });
    await expect(service.completeTwoFactorLogin('challenge', '123456')).rejects.toBeInstanceOf(UnauthorizedException);
    expect(twoFactor.consumeCode).not.toHaveBeenCalled();
  });

  it('ends other sessions when 2FA is turned on', async () => {
    const { service, jwtService, usersService } = enrolled();
    const result = await service.enableTwoFactor('u1', '123456');
    // The one method that also drops restore credentials (ABA-1009): they would skip the prompt.
    expect(usersService.bumpTokenVersion).toHaveBeenCalledWith('u1');
    expect(result.recoveryCodes).toEqual(['x']);
    expect(jwtService.signAsync.mock.calls[0][0].tv).toBe(3);
  });

  it('ends other sessions the same way when 2FA is turned off', async () => {
    const { service, usersService } = enrolled();
    await service.disableTwoFactor('u1', '123456');
    expect(usersService.bumpTokenVersion).toHaveBeenCalledWith('u1');
  });

  it('does not turn 2FA off when the code is wrong', async () => {
    const { service, twoFactor } = enrolled();
    twoFactor.consumeCode.mockRejectedValue(new BadRequestException('bad'));
    await expect(service.disableTwoFactor('u1', '000000')).rejects.toBeInstanceOf(BadRequestException);
    expect(twoFactor.remove).not.toHaveBeenCalled();
  });
});

describe('AuthService — changePassword', () => {
  const user = {
    id: 'u1',
    email: 'a@b.pl',
    language: 'pl',
    passwordHash: bcrypt.hashSync('Secret123', 4),
    isActive: true,
    tokenVersion: 3,
  };
  const dto = { currentPassword: 'Secret123', newPassword: 'Another456' };

  function setup(overrides: Record<string, unknown> = {}) {
    const ctx = makeService();
    ctx.usersService.findById.mockResolvedValue({ ...user, ...overrides });
    return ctx;
  }
  const codeOf = (promise: Promise<unknown>) => promise.then(() => 'ok', (e) => e.getResponse().code);

  it('stores the new hash, signs at the NEW version and mails in the user language', async () => {
    const { service, usersService, jwtService, mailService } = setup();

    const res = await service.changePassword('u1', dto);

    const [id, hash] = usersService.setPasswordAndRevoke.mock.calls[0];
    expect(id).toBe('u1');
    expect(await bcrypt.compare('Another456', hash)).toBe(true);
    expect(jwtService.signAsync).toHaveBeenCalledWith({ sub: 'u1', email: 'a@b.pl', tv: 4 }, expect.anything());
    expect(res).toEqual({ accessToken: 'jwt-token', refreshToken: 'jwt-token' });
    expect(mailService.sendAccountNoticeEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'a@b.pl', heading: 'Hasło zostało zmienione' }),
    );
  });

  it('still succeeds when the e-mail cannot be sent', async () => {
    const { service, mailService } = setup();
    mailService.sendAccountNoticeEmail.mockRejectedValue(new Error('smtp'));
    await expect(service.changePassword('u1', dto)).resolves.toHaveProperty('accessToken');
  });

  it('refuses a wrong password, an unchanged one and a passwordless account', async () => {
    const wrong = setup();
    expect(await codeOf(wrong.service.changePassword('u1', { ...dto, currentPassword: 'nope' }))).toBe('CHANGE_PASSWORD_WRONG');
    expect(wrong.usersService.setPasswordAndRevoke).not.toHaveBeenCalled();

    const same = setup();
    expect(await codeOf(same.service.changePassword('u1', { ...dto, newPassword: 'Secret123' }))).toBe('CHANGE_PASSWORD_SAME');

    const google = setup({ passwordHash: null });
    expect(await codeOf(google.service.changePassword('u1', dto))).toBe('CHANGE_PASSWORD_NO_PASSWORD');
  });

  it('asks an enrolled user for a code and spends it only after the password matched', async () => {
    const { service, twoFactor, usersService } = setup();
    twoFactor.isEnabled.mockResolvedValue(true);

    expect(await codeOf(service.changePassword('u1', dto))).toBe('CHANGE_PASSWORD_CODE_REQUIRED');
    await codeOf(service.changePassword('u1', { ...dto, currentPassword: 'nope', code: '123456' }));
    expect(twoFactor.consumeCode).not.toHaveBeenCalled();

    await service.changePassword('u1', { ...dto, code: '123456' });
    expect(twoFactor.consumeCode).toHaveBeenCalledWith('u1', '123456');
    expect(usersService.setPasswordAndRevoke).toHaveBeenCalledTimes(1);
  });

  it('does not change anything on a wrong code', async () => {
    const { service, twoFactor, usersService } = setup();
    twoFactor.isEnabled.mockResolvedValue(true);
    twoFactor.consumeCode.mockRejectedValue(new BadRequestException({ code: 'TWO_FACTOR_INVALID_CODE' }));
    expect(await codeOf(service.changePassword('u1', { ...dto, code: '000000' }))).toBe('TWO_FACTOR_INVALID_CODE');
    expect(usersService.setPasswordAndRevoke).not.toHaveBeenCalled();
  });

  it('is rate limited and fails CLOSED when Redis is down', async () => {
    const { service, usersService, cache } = setup();
    for (let i = 0; i < 5; i++) await service.changePassword('u1', { ...dto, currentPassword: 'nope' }).catch(() => undefined);
    const limited = await service.changePassword('u1', dto).catch((e) => e);
    expect((limited as HttpException).getStatus()).toBe(429);

    cache.incrementWindow.mockRejectedValue(new Error('redis down'));
    const closed = await service.changePassword('u2', dto).catch((e) => e);
    expect((closed as HttpException).getStatus()).toBe(429);
    expect(usersService.setPasswordAndRevoke).not.toHaveBeenCalled();
  });
});

describe('AuthService — resendVerificationEmail', () => {
  it.each([
    ['unknown', null],
    ['verified', { id: 'u1', email: 'a@example.com', isVerified: true }],
    ['unverified', { id: 'u1', email: 'a@example.com', isVerified: false }],
  ])('rate-limits an %s address the same way, so a 429 reveals nothing', async (_name, user) => {
    const { service, usersService } = makeService();
    usersService.findByEmail.mockResolvedValue(user);

    for (let i = 0; i < 3; i++) await service.resendVerificationEmail('a@example.com');

    await expect(service.resendVerificationEmail('a@example.com')).rejects.toThrow(HttpException);
  });
});
