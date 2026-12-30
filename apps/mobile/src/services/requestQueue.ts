/**
 * Reads wait in line (ABA-1113): a cold start asked for more than twenty things at once, which is what
 * the proxy's rate limit is there to stop. Writes and AI requests never wait here: a write must not
 * stand behind a screen's reads, and one slow AI answer must not hold everything else.
 */
export const MAX_PARALLEL_READS = 6;
export const RETRY_DELAY_MS = 1000;

const UNQUEUED_ROUTES = /^\/(ai|insights)(\/|\?|$)/;
/** Answers from the proxy or an overloaded server: the request itself is fine. */
const RETRY_STATUSES = new Set([429, 502, 503, 504]);

export function isRead(method: string | undefined): boolean {
  return !method || method.toUpperCase() === 'GET';
}

export function isQueued(endpoint: string, method: string | undefined): boolean {
  return isRead(method) && !UNQUEUED_ROUTES.test(endpoint);
}

let writes = 0;

/** Call when a write is sent and again when it settles: a read already on its way may predate it. */
export function noteWrite(): void {
  writes += 1;
}

/**
 * One answer for identical reads that overlap (ABA-1116): several screens ask for the same list at start.
 * A read asked for after a write never joins one sent before it.
 */
export function createReadSharing() {
  const inFlight = new Map<string, { writes: number; answer: Promise<unknown> }>();
  return function share<T>(key: string, send: () => Promise<T>): Promise<T> {
    const running = inFlight.get(key);
    if (running && running.writes === writes) return running.answer as Promise<T>;
    const entry = { writes, answer: send() };
    inFlight.set(key, entry);
    const forget = () => {
      if (inFlight.get(key) === entry) inFlight.delete(key);
    };
    entry.answer.then(forget, forget);
    return entry.answer;
  };
}

export function createLimiter(max: number) {
  let running = 0;
  const waiting: Array<() => void> = [];
  return async function run<T>(work: () => Promise<T>): Promise<T> {
    // A finishing job hands its place over directly, so `running` never exceeds `max`.
    if (running >= max) await new Promise<void>((resolve) => waiting.push(resolve));
    else running += 1;
    try {
      return await work();
    } finally {
      const next = waiting.shift();
      if (next) next();
      else running -= 1;
    }
  };
}

/**
 * Runs a read, and once more when the connection failed or the server was too busy to answer. A
 * timeout is not repeated (the user already waited that long), nor is a request its caller cancelled.
 */
export async function withOneRetry<R extends { status: number }>(
  send: () => Promise<R>,
  { delayMs = RETRY_DELAY_MS, cancelled = () => false }: { delayMs?: number; cancelled?: () => boolean } = {},
): Promise<R> {
  let first: R | null = null;
  try {
    first = await send();
    if (!RETRY_STATUSES.has(first.status)) return first;
  } catch (e) {
    // `fetch` rejects with a TypeError when there was no answer at all.
    if (!(e instanceof TypeError) || cancelled()) throw e;
  }
  // Spread out, or everything that failed together would come back together.
  await new Promise((resolve) => setTimeout(resolve, delayMs * (1 + Math.random())));
  if (first && cancelled()) return first;
  return send();
}
