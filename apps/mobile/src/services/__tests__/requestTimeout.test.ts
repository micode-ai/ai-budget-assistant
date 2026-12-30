import { HttpClient } from '../http-client';
import { LONG_TIMEOUT_MS, ORDINARY_TIMEOUT_MS, RequestTimeoutError, requestTimeoutMs, withTimeout } from '../requestTimeout';
import { isRetriableSyncError } from '@/stores/syncRetry';

jest.mock('../secureStorage', () => ({
  secureStorage: { getItem: jest.fn(async () => 'token-1'), setItem: jest.fn(), removeItem: jest.fn(async () => {}) },
}));
jest.mock('../connectivity', () => ({ reportApiFetchFailure: jest.fn(), reportApiResponse: jest.fn() }));
jest.mock('@/features/about/clientHeaders', () => ({ clientHeaders: () => ({}) }));

const answer = (status: number, body: unknown = {}) => ({
  ok: status < 400, status, text: async () => JSON.stringify(body), json: async () => body,
});
const setFetch = (fn: jest.Mock) => { (globalThis as { fetch: unknown }).fetch = fn; return fn; };

it('gives AI, whole loads and large bodies longer than ordinary requests', () => {
  expect(requestTimeoutMs('/budgets')).toBe(ORDINARY_TIMEOUT_MS);
  expect(requestTimeoutMs('/expenses?limit=1')).toBe(LONG_TIMEOUT_MS);
  expect(requestTimeoutMs('/ai/chat')).toBe(LONG_TIMEOUT_MS);
  expect(requestTimeoutMs('/aids')).toBe(ORDINARY_TIMEOUT_MS);
  expect(requestTimeoutMs('/budgets', 'x'.repeat(300_000))).toBe(LONG_TIMEOUT_MS);
});

it('gives up on a stalled request, aborts it, and leaves it retriable', async () => {
  let signal: AbortSignal | undefined;
  setFetch(jest.fn((_url, init) => { signal = init.signal; return new Promise(() => {}); }));
  const error = await new HttpClient('http://api').request('/x', { timeoutMs: 10 }).catch((e) => e);
  expect(error).toBeInstanceOf(RequestTimeoutError);
  expect(signal?.aborted).toBe(true);
  expect(isRetriableSyncError(error)).toBe(true);
});

it('counts reading the body too', async () => {
  setFetch(jest.fn(async () => ({ ok: true, status: 200, text: () => new Promise(() => {}) })));
  await expect(new HttpClient('http://api').request('/x', { timeoutMs: 10 })).rejects.toBeInstanceOf(RequestTimeoutError);
});

it("passes the caller's own abort on", async () => {
  const outer = new AbortController();
  const work = withTimeout(1000, (s) => new Promise((_, reject) => s.addEventListener('abort', () => reject(new Error('mine')))), outer.signal);
  outer.abort();
  await expect(work).rejects.toThrow('mine');
});

describe('session refresh', () => {
  const run = async (refresh: () => Promise<unknown>) => {
    setFetch(jest.fn(async (url: string) => (url.endsWith('/auth/refresh') ? refresh() : answer(401))));
    const client = new HttpClient('http://api');
    const logout = jest.fn();
    client.setLogoutHandler(logout);
    await expect(client.request('/x')).rejects.toThrow();
    return logout;
  };

  it('signs out only when the server refuses the session', async () => {
    expect(await run(async () => answer(401))).toHaveBeenCalledTimes(1);
  });

  it.each([429, 503])('keeps the user signed in on HTTP %i', async (status) => {
    expect(await run(async () => answer(status))).not.toHaveBeenCalled();
  });

  it('keeps the user signed in when the refresh gets no answer', async () => {
    expect(await run(async () => { throw new TypeError('Network request failed'); })).not.toHaveBeenCalled();
  });
});
