import { createLimiter, isQueued, withOneRetry } from '../requestQueue';

const later = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

describe('createLimiter', () => {
  it('never runs more than the limit, and runs everything', async () => {
    const run = createLimiter(3);
    let now = 0;
    let peak = 0;
    const done = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        run(async () => {
          now += 1;
          peak = Math.max(peak, now);
          await later(1);
          now -= 1;
          return i;
        }),
      ),
    );
    expect(peak).toBe(3);
    expect(done).toHaveLength(20);
  });

  it('gives the place back when a request fails', async () => {
    const run = createLimiter(1);
    await expect(run(() => Promise.reject(new Error('x')))).rejects.toThrow('x');
    await expect(run(() => Promise.resolve('ok'))).resolves.toBe('ok');
  });
});

describe('isQueued', () => {
  it('queues reads only, and lets AI pass', () => {
    expect(isQueued('/expenses?limit=1', undefined)).toBe(true);
    expect(isQueued('/expenses', 'POST')).toBe(false);
    expect(isQueued('/insights/anomalies', 'GET')).toBe(false);
    expect(isQueued('/ai/usage', 'GET')).toBe(false);
  });
});

describe('withOneRetry', () => {
  const opts = { delayMs: 0 };

  it('repeats once after no answer and after a busy server', async () => {
    const offline = jest.fn().mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValue({ status: 200 });
    await expect(withOneRetry(offline, opts)).resolves.toEqual({ status: 200 });
    const busy = jest.fn().mockResolvedValue({ status: 429 });
    await expect(withOneRetry(busy, opts)).resolves.toEqual({ status: 429 });
    expect(offline).toHaveBeenCalledTimes(2);
    expect(busy).toHaveBeenCalledTimes(2);
  });

  it('does not repeat an ordinary refusal, a timeout or a cancelled request', async () => {
    const refused = jest.fn().mockResolvedValue({ status: 404 });
    await withOneRetry(refused, opts);
    const slow = jest.fn().mockRejectedValue(new Error('The server took too long to answer'));
    await expect(withOneRetry(slow, opts)).rejects.toThrow('too long');
    const cancelled = jest.fn().mockRejectedValue(new TypeError('aborted'));
    await expect(withOneRetry(cancelled, { ...opts, cancelled: () => true })).rejects.toThrow('aborted');
    for (const f of [refused, slow, cancelled]) expect(f).toHaveBeenCalledTimes(1);
  });
});
