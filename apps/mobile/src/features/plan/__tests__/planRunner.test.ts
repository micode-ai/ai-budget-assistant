import { createPlanRunner, settleWithin } from '../planRunner';

const flush = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };

describe('planRunner', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('runs queued runs in order, never concurrently', async () => {
    const r = createPlanRunner(1000);
    const log: string[] = [];
    let release!: () => void;
    const first = r.enqueue(async () => {
      log.push('a:start');
      await new Promise<void>((res) => { release = res; });
      log.push('a:end');
    });
    await flush();
    const second = r.enqueue(async () => { log.push('b'); });
    await flush();
    expect(log).toEqual(['a:start']);
    release();
    await Promise.all([first, second]);
    // a was superseded by b's generation but already running: b starts only after a settled
    expect(log).toEqual(['a:start', 'a:end', 'b']);
  });

  it('a superseded run sees isCurrent false and can stop', async () => {
    const r = createPlanRunner(1000);
    let stale: (() => boolean) | undefined;
    let release!: () => void;
    const first = r.enqueue(async (isCurrent) => {
      stale = isCurrent;
      await new Promise<void>((res) => { release = res; });
    });
    await flush();
    const second = r.enqueue(async () => {});
    expect(stale!()).toBe(false);
    release();
    await Promise.all([first, second]);
  });

  it('continues after a rejected run', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const r = createPlanRunner(1000);
    await r.enqueue(async () => { throw new Error('boom'); });
    const ran = jest.fn();
    await r.enqueue(async () => { ran(); });
    expect(ran).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('a hung run does not block the next run past the bound', async () => {
    const r = createPlanRunner(1000);
    const hung = r.enqueue(() => new Promise<void>(() => {}));
    await flush();
    const ran = jest.fn();
    const next = r.enqueue(async () => { ran(); });
    await flush();
    expect(ran).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1000);
    await next;
    expect(ran).toHaveBeenCalled();
    void hung;
  });

  it('reset (logout) makes a pending run stale and frees the queue', async () => {
    const r = createPlanRunner(1000);
    let stale: (() => boolean) | undefined;
    void r.enqueue((isCurrent) => { stale = isCurrent; return new Promise<void>(() => {}); });
    await flush();
    r.reset();
    expect(stale!()).toBe(false);
    const ran = jest.fn();
    await r.enqueue(async () => { ran(); });
    expect(ran).toHaveBeenCalled();
  });

  it('a run queued before reset never runs', async () => {
    const r = createPlanRunner(1000);
    void r.enqueue(() => new Promise<void>(() => {}));
    await flush();
    const ran = jest.fn();
    const queued = r.enqueue(async () => { ran(); });
    r.reset();
    jest.advanceTimersByTime(1000);
    await queued;
    expect(ran).not.toHaveBeenCalled();
  });
});

describe('settleWithin', () => {
  it('resolves on timeout for a never-settling promise and on rejection', async () => {
    jest.useFakeTimers();
    const p = settleWithin(new Promise(() => {}), 50);
    jest.advanceTimersByTime(50);
    await p;
    await settleWithin(Promise.reject(new Error('x')), 50);
    jest.useRealTimers();
  });

  // Catches: the loader unable to tell a timed-out load from one that answered.
  it('reports whether the promise settled in time', async () => {
    jest.useFakeTimers();
    const hung = settleWithin(new Promise(() => {}), 50);
    jest.advanceTimersByTime(50);
    await expect(hung).resolves.toBe(false);
    await expect(settleWithin(Promise.resolve(), 50)).resolves.toBe(true);
    await expect(settleWithin(Promise.reject(new Error('x')), 50)).resolves.toBe(true);
    jest.useRealTimers();
  });
});
