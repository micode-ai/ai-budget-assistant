import { secureStorage } from './secureStorage';
import { isDemoAccountId, DemoAccountOfflineError } from '@/features/demo/demoAccount';
import { reportApiFetchFailure, reportApiResponse } from './connectivity';
import { clientHeaders } from '@/features/about/clientHeaders';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000/api/v1';

export interface RequestOptions extends RequestInit {
  skipAuth?: boolean;
  /**
   * A USER-scoped route (`JwtAuthGuard` only, e.g. `/support/*`): send no `X-Account-Id` and skip
   * the sample-data gate, which exists only because the server does not know demo account ids.
   * The bearer token is still sent. Default `false`: every other caller is unchanged.
   */
  skipAccountScope?: boolean;
}

export class HttpClient {
  baseUrl: string;
  accountIdGetter: (() => string | null) | null = null;
  logoutHandler: (() => void) | null = null;
  accountDeletedHandler: (() => void) | null = null;
  isLoggingOut = false;
  // Single-flight refresh: when an access token expires, MANY parallel API
  // calls 401 at once and each used to fire its own POST /auth/refresh —
  // N redundant network calls per expiry. All concurrent callers now await
  // one shared in-flight refresh promise.
  private refreshInFlight: Promise<boolean> | null = null;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  setAccountIdGetter(getter: () => string | null) {
    this.accountIdGetter = getter;
  }

  setLogoutHandler(handler: () => void) {
    this.logoutHandler = handler;
  }

  setAccountDeletedHandler(handler: () => void) {
    this.accountDeletedHandler = handler;
  }

  async getAuthToken(): Promise<string | null> {
    try {
      return await secureStorage.getItem('accessToken');
    } catch {
      return null;
    }
  }

  async refreshToken(): Promise<boolean> {
    // Coalesce concurrent refreshes into one in-flight call.
    if (this.refreshInFlight) return this.refreshInFlight;

    this.refreshInFlight = this.doRefreshToken().finally(() => {
      this.refreshInFlight = null;
    });
    return this.refreshInFlight;
  }

  private async doRefreshToken(): Promise<boolean> {
    try {
      const refreshToken = await secureStorage.getItem('refreshToken');
      if (!refreshToken) return false;

      const response = await fetch(`${this.baseUrl}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });

      if (!response.ok) return false;

      const data = await response.json();
      await secureStorage.setItem('accessToken', data.accessToken);
      // The server now returns a fresh refresh token with every refresh
      // (sliding session) — persist it so an active user's window keeps
      // extending and they are never force-logged-out by the 7-day expiry.
      if (data.refreshToken) {
        await secureStorage.setItem('refreshToken', data.refreshToken);
      }
      return true;
    } catch {
      return false;
    }
  }

  async request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
    const { skipAuth = false, skipAccountScope = false, ...fetchOptions } = options;

    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      // Which build is calling, for the admin users table (ABA-813).
      ...clientHeaders(),
      ...options.headers,
    };

    if (!skipAuth) {
      const token = await this.getAuthToken();
      if (token) {
        (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
      }

      const accountId = skipAccountScope ? null : this.accountIdGetter?.();
      // A caller that names the account explicitly (a read of ANOTHER account than the current one,
      // e.g. the group budget mirror's target account, ABA-661) keeps it; everything else gets the
      // current account, as before.
      const explicit = (headers as Record<string, string>)['X-Account-Id'];
      // Sample-data accounts are local-only: the server does not know them, so never send them.
      if (!skipAccountScope && isDemoAccountId(explicit ?? accountId)) throw new DemoAccountOfflineError();
      if (accountId && !explicit) {
        (headers as Record<string, string>)['X-Account-Id'] = accountId;
      }
    }

    const url = `${this.baseUrl}${endpoint}`;

    let response: Response;
    try {
      response = await fetch(url, {
        ...fetchOptions,
        headers,
      });
      reportApiResponse();
    } catch (e) {
      // Only an offline CANDIDATE: connectivity confirms with a /health probe (ABA-648).
      reportApiFetchFailure();
      throw e;
    }

    if (response.status === 401 && !skipAuth) {
      if (this.isLoggingOut) {
        throw new Error('Session expired');
      }

      const refreshed = await this.refreshToken();
      if (refreshed) {
        const newToken = await this.getAuthToken();
        if (newToken) {
          (headers as Record<string, string>)['Authorization'] = `Bearer ${newToken}`;
        }
        response = await fetch(url, {
          ...fetchOptions,
          headers,
        });
      } else {
        if (!this.isLoggingOut) {
          this.isLoggingOut = true;
          await secureStorage.removeItem('accessToken');
          await secureStorage.removeItem('refreshToken');
          this.logoutHandler?.();
          this.isLoggingOut = false;
        }
        throw new Error('Session expired');
      }
    }

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Request failed' }));
      const message = Array.isArray(error.message)
        ? error.message.join('\n')
        : error.message || `HTTP ${response.status}`;
      const apiError: any = new Error(message);
      apiError.status = response.status;
      apiError.details = error.details;
      apiError.code = typeof error.code === 'string' ? error.code : undefined;
      // The parsed error body as sent. Callers whose endpoint answers in a different shape than
      // `{ message, code }` (the OAuth consent routes answer RFC 6749 `{ error, error_description }`)
      // read it from here; nothing else changes for existing callers.
      apiError.body = error;
      // The owner deleted or archived the account this request named: the app must reload its list.
      if (apiError.code === 'ACCOUNT_DELETED' || apiError.code === 'ACCOUNT_ARCHIVED') this.accountDeletedHandler?.();
      throw apiError;
    }

    const text = await response.text();
    return text ? JSON.parse(text) : (undefined as unknown as T);
  }
}

export const httpClient = new HttpClient(API_BASE_URL);
