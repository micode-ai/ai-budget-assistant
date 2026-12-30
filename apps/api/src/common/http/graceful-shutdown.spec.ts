import { createServer, get, Server } from 'http';
import { AddressInfo } from 'net';
import { createShutdown } from './graceful-shutdown';

const later = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

describe('createShutdown', () => {
  let server: Server;
  const start = async (answerAfter: number, onSent?: () => void) => {
    server = createServer((_req, res) => {
      if (onSent) res.once('finish', onSent);
      setTimeout(() => res.end('done'), answerAfter);
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
    return () =>
      new Promise<string>((resolve, reject) =>
        get(url, (res) => {
          let body = '';
          res.on('data', (part) => (body += part));
          res.on('end', () => resolve(body));
        }).on('error', reject),
      );
  };
  afterEach(() => server.closeAllConnections());

  it('answers the request in progress before closing the app, and takes no new one', async () => {
    const steps: string[] = [];
    const ask = await start(300, () => steps.push('sent'));
    const stop = createShutdown(server, async () => { steps.push('closed'); });
    const answer = ask();
    await later(100);
    const stopped = stop();
    await expect(ask()).rejects.toThrow(/ECONNREFUSED/);
    await stopped;
    // Ordered on the server: the client reads the body a moment after it was sent.
    expect(steps).toEqual(['sent', 'closed']);
    await expect(answer).resolves.toBe('done');
  });

  it('does not wait longer than the limit, and closes once however often it is asked', async () => {
    const ask = await start(400);
    const close = jest.fn(async () => undefined);
    const stop = createShutdown(server, close, 50);
    void ask().catch(() => undefined);
    await later(30);
    await Promise.all([stop(), stop()]);
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('does not hang on an app that cannot close', async () => {
    await start(0);
    await createShutdown(server, () => new Promise(() => undefined), 50, 50)();
    await createShutdown(server, () => Promise.reject(new Error('x')), 50, 50)();
  });
});
