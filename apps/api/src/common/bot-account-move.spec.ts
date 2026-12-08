import { ConflictException, NotFoundException } from '@nestjs/common';
import {
  BotAccountMoveService,
  accountMoveOfferKey,
  buildAccountMoveText,
  confirmedExpense,
  type AccountMoveOffer,
} from './bot-account-move';
import { createBotT, sharedMessages } from './bot-i18n/shared-messages';

type Member = { role: string; account: { id: string; name: string; encryptionTier: number; tripStatus: string | null } };
const m = (id: string, role = 'owner', extra: Partial<Member['account']> = {}): Member => ({
  role,
  account: { id, name: id === 'fam' ? 'Family' : 'Me', encryptionTier: 0, tripStatus: null, ...extra },
});
const g = (accountId: string, n: number) => ({ accountId, _count: { _all: n }, _max: { date: new Date('2026-12-01') } });

function make(opts: { members?: Member[]; groups?: unknown[]; cached?: unknown; source?: unknown; moveError?: Error } = {}) {
  const store = new Map<string, unknown>();
  const prisma: any = {
    accountMember: {
      findMany: jest.fn().mockResolvedValue(opts.members ?? [m('me'), m('fam')]),
      findUnique: jest.fn().mockResolvedValue(
        'source' in opts ? opts.source : { role: 'owner', account: { tripStatus: null } },
      ),
    },
    expense: { groupBy: jest.fn().mockResolvedValue(opts.groups ?? []) },
  };
  const cache: any = {
    set: jest.fn(async (k: string, v: unknown) => void store.set(k, v)),
    get: jest.fn(async (k: string) => (opts.cached !== undefined ? opts.cached : store.get(k) ?? null)),
    del: jest.fn(async () => undefined),
  };
  const cross: any = {
    moveToAccount: jest.fn(async () => {
      if (opts.moveError) throw opts.moveError;
      return { id: 'e1', accountId: 'fam', categoryId: null };
    }),
  };
  return { svc: new BotAccountMoveService(prisma, cache, cross), prisma, cache, cross };
}

const req = { userId: 'u1', accountId: 'me', expenseId: 'e1', merchant: 'Biedronka', description: 'groceries' };
const offer: AccountMoveOffer = {
  userId: 'u1',
  expenseId: 'e1',
  sourceAccountId: 'me',
  targetAccountId: 'fam',
  targetAccountName: 'Family',
  label: 'Biedronka',
};

describe('BotAccountMoveService.createOffer', () => {
  it('offers the account the merchant is booked on, counting the saved row on the source', async () => {
    const { svc, prisma, cache } = make({ groups: [g('fam', 4), g('me', 1)] });
    const r = await svc.createOffer('telegram', req);
    expect(r?.offer).toEqual(offer);
    const where = prisma.expense.groupBy.mock.calls[0][0].where;
    expect(where.merchant).toEqual({ equals: 'Biedronka', mode: 'insensitive' });
    expect(where.accountId).toEqual({ in: ['me', 'fam'] });
    expect(cache.set).toHaveBeenCalledWith(accountMoveOfferKey('telegram', r!.offerId), offer, 86400);
  });

  it('matches on the description when there is no merchant', async () => {
    const { svc, prisma } = make({ groups: [g('fam', 3)] });
    const r = await svc.createOffer('wa', { ...req, merchant: null, description: ' Lunch ' });
    expect(r?.offer.label).toBe('Lunch');
    expect(prisma.expense.groupBy.mock.calls[0][0].where.description).toEqual({ equals: 'Lunch', mode: 'insensitive' });
  });

  it('asks nothing for a short or empty key, a single eligible account, or a viewer source', async () => {
    expect(await make().svc.createOffer('slack', { ...req, merchant: '', description: 'ab' })).toBeNull();
    const one = make({ members: [m('me'), m('fam', 'viewer')] });
    expect(await one.svc.createOffer('slack', req)).toBeNull();
    expect(one.prisma.expense.groupBy).not.toHaveBeenCalled();
    expect(await make({ members: [m('me', 'viewer'), m('fam')] }).svc.createOffer('slack', req)).toBeNull();
  });

  it('is null when the rule does not hold', async () => {
    expect(await make({ groups: [g('fam', 2)] }).svc.createOffer('telegram', req)).toBeNull();
    expect(await make({ groups: [g('fam', 5), g('me', 3)] }).svc.createOffer('telegram', req)).toBeNull();
  });
});

describe('BotAccountMoveService.move', () => {
  it('moves the row once and drops the offer', async () => {
    const { svc, cross, cache } = make({ cached: offer });
    expect(await svc.move('telegram', 'o1', 'u1')).toEqual({ status: 'moved', offer });
    expect(cross.moveToAccount).toHaveBeenCalledWith('me', 'u1', 'e1', { targetAccountId: 'fam' });
    expect(cache.del).toHaveBeenCalledWith('telegram:acct_move:o1');
  });

  it('ignores someone else and reports an expired offer', async () => {
    expect((await make({ cached: offer }).svc.move('slack', 'o1', 'u2')).status).toBe('not_owner');
    expect((await make({ cached: null }).svc.move('slack', 'o1', 'u1')).status).toBe('expired');
  });

  it('refuses a viewer or an archived trip on the source', async () => {
    expect((await make({ cached: offer, source: { role: 'viewer', account: { tripStatus: null } } }).svc.move('wa', 'o', 'u1')).status).toBe('viewer');
    expect((await make({ cached: offer, source: { role: 'owner', account: { tripStatus: 'archived' } } }).svc.move('wa', 'o', 'u1')).status).toBe('viewer');
    expect((await make({ cached: offer, source: null }).svc.move('wa', 'o', 'u1')).status).toBe('viewer');
  });

  it('maps the move errors', async () => {
    expect((await make({ cached: offer, moveError: new ConflictException({ code: 'EXPENSE_ALREADY_IN_TARGET' }) }).svc.move('wa', 'o', 'u1')).status).toBe('already');
    expect((await make({ cached: offer, moveError: new NotFoundException() }).svc.move('wa', 'o', 'u1')).status).toBe('expired');
    expect((await make({ cached: offer, moveError: new Error('db') }).svc.move('wa', 'o', 'u1')).status).toBe('failed');
  });
});

describe('confirmedExpense', () => {
  it('reads only a successful create_expense', () => {
    expect(confirmedExpense({ actionType: 'create_expense', success: true, data: { id: 'e1', description: 'Lunch' } })).toEqual({ id: 'e1', description: 'Lunch' });
    expect(confirmedExpense({ actionType: 'create_income', success: true, data: { id: 'i1' } })).toBeNull();
    expect(confirmedExpense({ actionType: 'create_expense', success: false })).toBeNull();
    expect(confirmedExpense(undefined)).toBeNull();
  });
});

describe('account-move copy', () => {
  const langs = ['en', 'ru', 'ua', 'de', 'es', 'fr', 'pl', 'be', 'nl', 'pt', 'br'];
  it('has every message in every language', () => {
    for (const key of ['accountMoveOffer', 'accountMoveButton', 'accountMoveDone', 'accountMoveAlready', 'accountMoveExpired', 'accountMoveFailed']) {
      for (const l of langs) expect((sharedMessages as Record<string, Record<string, string>>)[key][l]).toBeTruthy();
    }
  });

  it("keeps the button within WhatsApp's 20-character limit", () => {
    for (const l of langs) expect([...(sharedMessages as any).accountMoveButton[l]].length).toBeLessThanOrEqual(20);
  });

  it('escapes user text on Telegram and puts no markup around it', () => {
    const t = createBotT(sharedMessages, { markup: 'html' });
    const esc = (s: string) => s.replace(/</g, '&lt;');
    const text = buildAccountMoveText({ ...offer, label: '<b>x</b>', targetAccountName: 'A&B' }, t, 'en', esc);
    expect(text).toContain('&lt;b>x&lt;/b>');
    expect(text).not.toContain('<b>');
  });
});
