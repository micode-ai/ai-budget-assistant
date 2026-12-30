import { secureStorage } from './secureStorage';
import { isDemoAccountId, DemoAccountOfflineError } from '@/features/demo/demoAccount';
import { reportApiFetchFailure, reportApiResponse } from './connectivity';
import { clientHeaders } from '@/features/about/clientHeaders';
import { MAX_PARALLEL_READS, createLimiter, createReadSharing, isQueued, isRead, noteWrite, withOneRetry } from './requestQueue';
import { REFRESH_TIMEOUT_MS, requestTimeoutMs, withTimeout } from './requestTimeout';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000/api/v1';

export interface RequestOptions extends RequestInit {
  skipAuth?: boolean;
  /**
   * A USER-scoped route (`JwtAuthGuard` only, e.g. `/support/*`): send no `X-Account-Id` and skip
   * the sample-data gate, which exists only because the server does not know demo account ids.
   * The bearer token is still sent. Default `false`: every other caller is unchanged.
   */
  skipAccountScope?: boolean;
  /** Overrides the limit `requestTimeoutMs` picks for the endpoint. */
  timeoutMs?: number;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the error body has no one shape
function parseErrorBody(text: string): any {
  try {
    return JSON.parse(text) ?? { message: 'Request failed' };
  } catch {
    return { message: 'Request failed' };
  }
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
  private readonly readQueue = createLimiter(MAX_PARALLEL_READS);
  private readonly shareRead = createReadSharing();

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

  /**
   * `false` = the session is over, and the caller signs the user out. A refresh that got no answer, or
   * a rate limit or server error, says nothing about the session: it throws, and the user stays in.
   */
  private async doRefreshToken(): Promise<boolean> {
    const refreshToken = await secureStorage.getItem('refreshToken').catch(() => null);
    if (!refreshToken) return false;

    const { status, data } = await withTimeout(REFRESH_TIMEOUT_MS, async (signal) => {
      const response = await fetch(`${this.baseUrl}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
        signal,
      });
      return { status: response.status, data: response.ok ? await response.json() : null };
    });
    if (status === 429 || status >= 500) {
      throw Object.assign(new Error(`Session refresh failed: HTTP ${status}`), { status });
    }
    if (!data) return false;

    try {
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
    const { skipAuth = false, skipAccountScope = false } = options;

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

    const exchange = () => this.exchange(endpoint, options, headers as Record<string, string>);
    let text: string;
    if (!isRead(options.method)) {
      noteWrite();
      text = await exchange().finally(noteWrite);
    } else if (isQueued(endpoint, options.method) && !options.signal && options.timeoutMs === undefined) {
      // The headers are part of the key: another account or another session is another question.
      text = await this.shareRead(`${skipAuth} ${endpoint} ${JSON.stringify(headers)}`, exchange);
    } else {
      text = await exchange();
    }
    // Parsed per caller, so one screen changing its copy cannot change another's.
    return text ? JSON.parse(text) : (undefined as unknown as T);
  }

  /** Sends one request, with the retry and the session refresh, and answers the body as text. */
  private async exchange(endpoint: string, options: RequestOptions, headers: Record<string, string>): Promise<string> {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars -- taken out of what goes to fetch
    const { skipAuth = false, skipAccountScope, timeoutMs, ...fetchOptions } = options;
    const url = `${this.baseUrl}${endpoint}`;

    // The limit covers the body too: on web `fetch` resolves at the headers.
    const sendOnce = () =>
      withTimeout(
        timeoutMs ?? requestTimeoutMs(endpoint, fetchOptions.body),
        async (signal) => {
          const answer = await fetch(url, { ...fetchOptions, headers, signal });
          return { ok: answer.ok, status: answer.status, text: await answer.text() };
        },
        fetchOptions.signal,
      );
    // The wait in line is outside the time limit, and a pause before the retry holds no place in it.
    const sendInTurn = () => (isQueued(endpoint, fetchOptions.method) ? this.readQueue(sendOnce) : sendOnce());
    const send = () =>
      isRead(fetchOptions.method)
        ? withOneRetry(sendInTurn, { cancelled: () => fetchOptions.signal?.aborted ?? false })
        : sendInTurn();

    let response: Awaited<ReturnType<typeof send>>;
    try {
      response = await send();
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
          headers['Authorization'] = `Bearer ${newToken}`;
        }
        response = await send();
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
      const error = parseErrorBody(response.text);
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

    return response.text;
  }
}

export const httpClient = new HttpClient(API_BASE_URL);
