import { isRead, noteWrite } from './requestQueue';

/**
 * How long a request may take. Without a limit a stalled connection held a screen until the platform
 * gave up. The proxy cuts an API answer that has not started after 60 seconds, so waiting much longer
 * than that only pays off while a large body is still travelling.
 */
export const REFRESH_TIMEOUT_MS = 30_000;
export const ORDINARY_TIMEOUT_MS = 60_000;
/** AI, documents and whole-account loads: native hands an answer over only when all of it arrived. */
export const LONG_TIMEOUT_MS = 180_000;
/** Files built on the server and downloaded whole. */
export const DOWNLOAD_TIMEOUT_MS = 600_000;

/** A body this large carries an image or a file. */
const LARGE_BODY_CHARS = 200_000;

const LONG_ROUTES =
  /^\/(ai|insights|expenses|incomes|sync|leaflets|reports|backups|utilities|investments|import-\w+|price-history|all-accounts)(\/|\?|$)/;

export function requestTimeoutMs(endpoint: string, body?: unknown): number {
  if (typeof body === 'string' && body.length > LARGE_BODY_CHARS) return LONG_TIMEOUT_MS;
  return LONG_ROUTES.test(endpoint) ? LONG_TIMEOUT_MS : ORDINARY_TIMEOUT_MS;
}

/** No `status`, like any failure without an answer: the offline queues keep the row and retry. */
export class RequestTimeoutError extends Error {
  readonly code = 'REQUEST_TIMEOUT';
  constructor() {
    super('The server took too long to answer');
    this.name = 'RequestTimeoutError';
  }
}

/**
 * Runs `work` with a signal that aborts after `ms`. The limit covers everything `work` awaits, so
 * reading the body belongs inside it. A caller's own signal still aborts, with its own error.
 */
export async function withTimeout<T>(
  ms: number,
  work: (signal: AbortSignal) => Promise<T>,
  outer?: AbortSignal | null,
): Promise<T> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (outer?.aborted) abort();
  outer?.addEventListener('abort', abort);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new RequestTimeoutError());
      abort();
    }, ms);
  });
  try {
    return await Promise.race([work(controller.signal), limit]);
  } finally {
    clearTimeout(timer);
    outer?.removeEventListener('abort', abort);
  }
}

/** `fetch` with a limit, for the requests that do not go through `HttpClient.request`. */
export function fetchWithTimeout(url: string, init: RequestInit, ms: number): Promise<Response> {
  // Uploads go through here, past the client that shares overlapping reads.
  if (!isRead(init.method)) {
    noteWrite();
    return withTimeout(ms, (signal) => fetch(url, { ...init, signal }), init.signal).finally(noteWrite);
  }
  return withTimeout(ms, (signal) => fetch(url, { ...init, signal }), init.signal);
}
