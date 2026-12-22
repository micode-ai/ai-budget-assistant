import * as bcrypt from 'bcrypt';
import { TwoFactorService } from './two-factor.service';
import { totpAt } from './totp.util';

const KEY = 'a'.repeat(64);

/** Just enough of Prisma for one user's row, honouring the conditional updates. */
function makeService(env: Record<string, string> = { TOTP_ENC_KEY: KEY }) {
  let row: any = null;
  const passwordHash = bcrypt.hashSync('Secret123', 4);
  const matches = (where: any) =>
    !!row &&
    Object.entries(where).every(([field, cond]: [string, any]) => {
      if (field === 'userId') return true;
      if (field === 'OR') return cond.some((c: any) => matches(c));
      if (cond === null || typeof cond !== 'object') return row[field] === cond;
      if ('lt' in cond) return row[field] !== null && row[field] < cond.lt;
      return JSON.stringify(row[field]) === JSON.stringify(cond.equals);
    });
  const prisma: any = {
    user: { findUnique: jest.fn(async () => ({ email: 'a@b.pl', passwordHash })) },
    userTwoFactor: {
      findUnique: jest.fn(async () => (row ? { ...row } : null)),
      upsert: jest.fn(async ({ create, update }: any) => {
        row = row ? { ...row, ...update } : { ...create };
      }),
      updateMany: jest.fn(async ({ where, data }: any) => {
        if (!matches(where)) return { count: 0 };
        row = { ...row, ...data };
        return { count: 1 };
      }),
      deleteMany: jest.fn(async () => {
        row = null;
      }),
    },
  };
  const counts = new Map<string, number>();
  const cache: any = {
    incrementWindow: jest.fn(async (key: string) => {
      counts.set(key, (counts.get(key) ?? 0) + 1);
      return counts.get(key);
    }),
    del: jest.fn(async (...keys: string[]) => keys.forEach((k) => counts.delete(k))),
  };
  const config: any = { get: (key: string) => env[key] };
  return { service: new TwoFactorService(prisma, cache, config), cache, getRow: () => row };
}

const step = () => Math.floor(Date.now() / 30000);

async function enrol(s: ReturnType<typeof makeService>) {
  const { secret } = await s.service.setup('u1', 'Secret123');
  const { recoveryCodes } = await s.service.enable('u1', totpAt(secret, step() - 1));
  return { secret, recoveryCodes };
}

describe('TwoFactorService', () => {
  it('stores neither the secret nor the recovery codes in clear', async () => {
    const s = makeService();
    const { secret, recoveryCodes } = await enrol(s);
    const stored = JSON.stringify(s.getRow());
    expect(stored).not.toContain(secret);
    expect(stored).not.toContain(recoveryCodes[0]);
  });

  it('refuses enrolment with a wrong password or without an encryption key', async () => {
    await expect(makeService().service.setup('u1', 'nope')).rejects.toMatchObject({
      response: { code: 'TWO_FACTOR_WRONG_PASSWORD' },
    });
    await expect(makeService({}).service.setup('u1', 'Secret123')).rejects.toMatchObject({ status: 503 });
  });

  it('is not enabled until the first code is confirmed', async () => {
    const s = makeService();
    await s.service.setup('u1', 'Secret123');
    expect(await s.service.isEnabled('u1')).toBe(false);
  });

  it('accepts a TOTP code once', async () => {
    const s = makeService();
    const { secret } = await enrol(s);
    const code = totpAt(secret, step());
    await expect(s.service.consumeCode('u1', code)).resolves.toBe('totp');
    await expect(s.service.consumeCode('u1', code)).rejects.toMatchObject({
      response: { code: 'TWO_FACTOR_INVALID_CODE' },
    });
  });

  it('accepts a recovery code once, even without the encryption key', async () => {
    const env = { TOTP_ENC_KEY: KEY } as Record<string, string>;
    const s = makeService(env);
    const { recoveryCodes } = await enrol(s);
    delete env.TOTP_ENC_KEY;
    await expect(s.service.consumeCode('u1', recoveryCodes[0])).resolves.toBe('recovery');
    await expect(s.service.consumeCode('u1', recoveryCodes[0])).rejects.toBeDefined();
    expect((await s.service.status('u1')).recoveryCodesLeft).toBe(9);
  });

  it('blocks the sixth wrong code, and fails closed when Redis is down', async () => {
    const s = makeService();
    const { secret } = await enrol(s);
    for (let i = 0; i < 5; i++) {
      await expect(s.service.consumeCode('u1', 'AAAA-AAAA-AAAA-AAAA')).rejects.toMatchObject({ status: 400 });
    }
    await expect(s.service.consumeCode('u1', totpAt(secret, step()))).rejects.toMatchObject({ status: 429 });

    s.cache.incrementWindow.mockRejectedValue(new Error('down'));
    await expect(s.service.consumeCode('u1', totpAt(secret, step()))).rejects.toMatchObject({ status: 429 });
  });
});
