import type {
  Account,
  TwoFactorChallengeResponse,
  TwoFactorStatusResponse,
  TwoFactorSetupResponse,
  ChangePasswordRequest,
  ChangePasswordResponse,
} from '@budget/shared-types';
import { httpClient } from './http-client';
import { getAcquisition } from './attribution';

export const authApi = {
  login(email: string, password: string) {
    return httpClient.request<
      | { twoFactorRequired?: undefined; accessToken: string; refreshToken: string; user: any; accounts: Account[] }
      | TwoFactorChallengeResponse
    >(
      '/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
        skipAuth: true,
      },
    );
  },

  loginTwoFactor(challengeToken: string, code: string) {
    return httpClient.request<{
      accessToken: string;
      refreshToken: string;
      user: any;
      accounts: Account[];
      recoveryCodeUsed: boolean;
      recoveryCodesLeft: number;
    }>('/auth/login/2fa', {
      method: 'POST',
      body: JSON.stringify({ challengeToken, code }),
      skipAuth: true,
    });
  },

  // The signed-in routes are per user, so no account header (and they work from sample data).
  getTwoFactorStatus() {
    return httpClient.request<TwoFactorStatusResponse>('/auth/2fa', { skipAccountScope: true });
  },

  setupTwoFactor(password: string) {
    return httpClient.request<TwoFactorSetupResponse>('/auth/2fa/setup', {
      method: 'POST',
      body: JSON.stringify({ password }),
      skipAccountScope: true,
    });
  },

  enableTwoFactor(code: string) {
    return httpClient.request<{ recoveryCodes: string[]; accessToken: string; refreshToken: string }>('/auth/2fa/enable', {
      method: 'POST',
      body: JSON.stringify({ code }),
      skipAccountScope: true,
    });
  },

  disableTwoFactor(code: string) {
    return httpClient.request<{ accessToken: string; refreshToken: string }>('/auth/2fa/disable', {
      method: 'POST',
      body: JSON.stringify({ code }),
      skipAccountScope: true,
    });
  },

  changePassword(dto: ChangePasswordRequest) {
    return httpClient.request<ChangePasswordResponse>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(dto),
      skipAccountScope: true,
    });
  },

  register(email: string, password: string, name: string, currencyCode?: string, referralCode?: string, language?: string) {
    return httpClient.request<{ accessToken: string; refreshToken: string; user: any; accounts: Account[] }>(
      '/auth/register',
      {
        method: 'POST',
        // Attribution is attached HERE, not threaded through authStore.register's
        // already six-positional-argument signature — that way both signup paths pick
        // it up by construction and no future caller can forget it.
        body: JSON.stringify({ email, password, name, currencyCode, referralCode, language, acquisition: getAcquisition() }),
        skipAuth: true,
      },
    );
  },

  loginWithGoogle(idToken: string, language?: string, currencyCode?: string, referralCode?: string) {
    return httpClient.request<{ accessToken: string; refreshToken: string; user: any; accounts: Account[] }>(
      '/auth/google',
      {
        method: 'POST',
        body: JSON.stringify({ idToken, language, currencyCode, referralCode, acquisition: getAcquisition() }),
        skipAuth: true,
      },
    );
  },

  forgotPassword(email: string) {
    return httpClient.request<{ message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
      skipAuth: true,
    });
  },

  resetPassword(email: string, code: string, newPassword: string) {
    return httpClient.request<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ email, code, newPassword }),
      skipAuth: true,
    });
  },

  verifyEmail(email: string, code: string) {
    return httpClient.request<{ message: string; accessToken?: string; refreshToken?: string; user?: any; accounts?: any[] }>(
      '/auth/verify-email',
      {
        method: 'POST',
        body: JSON.stringify({ email, code }),
        skipAuth: true,
      },
    );
  },

  resendVerificationEmail(email: string) {
    return httpClient.request<{ message: string }>('/auth/resend-verification', {
      method: 'POST',
      body: JSON.stringify({ email }),
      skipAuth: true,
    });
  },

  changeEmailRequest(dto: { newEmail: string; currentPassword: string }) {
    return httpClient.request<{ message: string }>('/auth/change-email/request', {
      method: 'POST',
      body: JSON.stringify(dto),
    });
  },

  logoutAll() {
    return httpClient.request<{ message: string; accessToken: string; refreshToken: string }>(
      '/auth/logout-all',
      { method: 'POST' },
    );
  },

  changeEmailConfirm(dto: { code: string }) {
    return httpClient.request<{ message: string; accessToken: string; refreshToken: string }>(
      '/auth/change-email/confirm',
      {
        method: 'POST',
        body: JSON.stringify(dto),
      },
    );
  },

  // Restore Credentials (Android "restore from backup" auto sign-in, ABA-465).
  // Registration runs while the user already has a session, so it's authenticated
  // like everything below it. Authentication runs with NO session at all — before
  // login, at app boot — so both of its calls are `skipAuth: true`, same as
  // `login`/`register` above.

  getRestoreRegistrationOptions() {
    return httpClient.request<unknown>('/auth/restore/register/options');
  },

  verifyRestoreRegistration(response: unknown) {
    return httpClient.request<{ ok: boolean }>('/auth/restore/register', {
      method: 'POST',
      body: JSON.stringify({ response }),
    });
  },

  getRestoreAuthenticationOptions() {
    return httpClient.request<unknown>('/auth/restore/options', { skipAuth: true });
  },

  verifyRestoreAuthentication(response: unknown) {
    return httpClient.request<{ accessToken: string; refreshToken: string; user: any; accounts: Account[] }>(
      '/auth/restore',
      {
        method: 'POST',
        body: JSON.stringify({ response }),
        skipAuth: true,
      },
    );
  },

  deleteRestoreCredentials() {
    return httpClient.request<void>('/auth/restore', { method: 'DELETE' });
  },
};
