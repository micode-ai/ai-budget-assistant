/**
 * Serialises the Plan tab's store loads without letting one hung request wedge every later run.
 *
 * Normal case: a new run waits for the previous one to settle, so two loads never overlap (single
 * SQLite connection). But the HTTP client has no timeout, so "settle" is not guaranteed: a new run
 * waits at most `waitBoundMs`, then proceeds. A generation counter makes the abandoned run stop
 * before its next step, and `reset()` (logout) bumps it so nothing carries into the next sign-in.
 * Import-free so it is testable with fake timers.
 */
export type RunStep = () => boolean;

export interface PlanRunner {
  /** Queue `run`; it receives `isCurrent`, false once a newer run or a reset superseded it. */
  enqueue: (run: (isCurrent: RunStep) => Promise<void>) => Promise<void>;
  reset: () => void;
}

/**
 * Waits for `promise` at most `ms`; never rejects. Resolves `true` if it settled (either way) in
 * time, `false` if the bound elapsed first.
 */
export function settleWithin(promise: Promise<unknown>, ms: number): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    const timer = setTimeout(() => resolve(false), ms);
    promise.then(
      () => { clearTimeout(timer); resolve(true); },
      () => { clearTimeout(timer); resolve(true); },
    );
  });
}

export function createPlanRunner(waitBoundMs: number): PlanRunner {
  let generation = 0;
  let tail: Promise<void> = Promise.resolve();

  return {
    enqueue(run) {
      const mine = ++generation;
      const previous = tail;
      const isCurrent: RunStep = () => mine === generation;
      const next = (async () => {
        await settleWithin(previous, waitBoundMs);
        if (!isCurrent()) return;
        try {
          await run(isCurrent);
        } catch (e) {
          console.warn('Plan tab: run failed', e);
        }
      })();
      tail = next;
      return next;
    },
    reset() {
      generation++;
      tail = Promise.resolve();
    },
  };
}
