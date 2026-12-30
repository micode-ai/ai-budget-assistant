import type { Server, ServerResponse } from 'http';
import { Logger } from '@nestjs/common';

/** Below the container's `stop_grace_period` (20 s), after which Docker kills the process. */
export const DRAIN_MS = 12_000;
export const CLOSE_MS = 4_000;

const within = (ms: number, work: Promise<unknown>) => {
  let timer: NodeJS.Timeout;
  const limit = new Promise<void>((resolve) => { timer = setTimeout(resolve, ms); });
  return Promise.race([work, limit]).finally(() => clearTimeout(timer));
};

/**
 * On a deploy: take no new connections, let the requests in progress finish, then close the app.
 * Nest's own shutdown hooks do it the other way round (Prisma and Redis first), so a request still
 * running lost its connections. Requests are counted, not sockets: an open admin WebSocket would
 * otherwise hold every deploy for the whole limit.
 */
export function createShutdown(server: Server, closeApp: () => Promise<void>, drainMs = DRAIN_MS, closeMs = CLOSE_MS) {
  const logger = new Logger('Shutdown');
  let active = 0;
  let onIdle: (() => void) | null = null;
  // First in line: a listener added after the app's own would miss a request it has already answered.
  server.prependListener('request', (_req: unknown, res: ServerResponse) => {
    active += 1;
    res.once('close', () => {
      active -= 1;
      if (active === 0) onIdle?.();
    });
  });

  let running: Promise<void> | null = null;
  return () =>
    (running ??= (async () => {
      logger.log(`Stopping, ${active} request(s) in progress`);
      server.close();
      if (active > 0) {
        await within(drainMs, new Promise<void>((resolve) => { onIdle = resolve; }));
        if (active > 0) logger.warn(`${active} request(s) did not finish in time`);
      }
      await within(closeMs, closeApp().catch((e: unknown) => logger.warn(`Close failed: ${(e as Error)?.message ?? e}`)));
    })());
}
