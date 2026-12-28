import { BudgetsService } from '../modules/budgets/budgets.service';
import { ProjectsService } from '../modules/projects/projects.service';
import { TagsService } from '../modules/tags/tags.service';
import { CategoriesService } from '../modules/categories/categories.service';
import { WalletService } from '../modules/wallet/wallet.service';

/** What each E2EE create/update route writes to the ciphertext columns. */

const CIPHER = JSON.stringify({ v: 1, kv: 1, fields: { name: { iv: 'i', ct: 'c', tag: 't' } } });
const SENT = { encryptedPayload: CIPHER, encryptionKeyVersion: 1 };
const CLEARED = { encryptedPayload: null, encryptionKeyVersion: null };
const embedding = { embedAndStore: jest.fn() };
const cache = { get: jest.fn(), set: jest.fn(), del: jest.fn(), incr: jest.fn() };

describe('tags', () => {
  const row = { id: 't1', name: 'trip', ...SENT };
  const prisma = {
    tag: {
      findFirst: jest.fn().mockResolvedValue(row),
      upsert: jest.fn().mockResolvedValue({ ...row, clientId: 'c1' }),
      update: jest.fn().mockResolvedValue(row),
    },
  };
  const service = new TagsService(prisma as never, embedding as never);

  it('stores the ciphertext on create', async () => {
    await service.create('a1', 'u1', { name: 'trip', ...SENT });
    expect(prisma.tag.upsert.mock.calls[0][0].create).toMatchObject(SENT);
  });

  it('drops it on a plaintext rename, keeps it on a colour change', async () => {
    await service.update('a1', 't1', { name: 'holiday' });
    expect(prisma.tag.update.mock.calls[0][0].data).toMatchObject(CLEARED);

    await service.update('a1', 't1', { name: 'trip', color: '#000000' });
    expect(prisma.tag.update.mock.calls[1][0].data).not.toHaveProperty('encryptedPayload');
  });
});

describe('projects', () => {
  const row = { id: 'p1', name: 'Renovation', description: null, budget: null, ...SENT };
  const prisma = {
    project: {
      findFirst: jest.fn().mockResolvedValue(row),
      findUnique: jest.fn().mockResolvedValue(row),
      upsert: jest.fn().mockResolvedValue(row),
      update: jest.fn().mockResolvedValue(row),
    },
  };
  const service = new ProjectsService(prisma as never, embedding as never);

  it('stores the ciphertext on create and drops it when a resend changes the name in plaintext', async () => {
    await service.create('a1', 'u1', { localId: 'l1', name: 'Renovation', ...SENT });
    expect(prisma.project.upsert.mock.calls[0][0].create).toMatchObject(SENT);
    expect(prisma.project.upsert.mock.calls[0][0].update).toMatchObject(SENT);

    await service.create('a1', 'u1', { localId: 'l1', name: 'Kitchen' });
    expect(prisma.project.upsert.mock.calls[1][0].update).toMatchObject(CLEARED);
  });

  it('drops it on a plaintext rename', async () => {
    await service.update('a1', 'p1', { name: 'Kitchen' });
    expect(prisma.project.update.mock.calls[0][0].data).toMatchObject(CLEARED);
  });
});

describe('budgets', () => {
  const row = { id: 'b1', name: 'Food', amount: 100, ...SENT };
  const tx = {
    budget: {
      create: jest.fn().mockResolvedValue(row),
      update: jest.fn().mockResolvedValue(row),
      findUnique: jest.fn().mockResolvedValue(row),
    },
  };
  const prisma = {
    budget: { findUnique: jest.fn().mockResolvedValue(null), findFirst: jest.fn().mockResolvedValue(row) },
    $transaction: jest.fn((run: (client: typeof tx) => unknown) => Promise.resolve(run(tx))),
  };
  const gamification = { checkAchievements: jest.fn().mockResolvedValue(undefined) };
  const service = new BudgetsService(prisma as never, gamification as never, cache as never);

  it('stores the ciphertext on create', async () => {
    await service.create('a1', 'u1', {
      localId: 'l1',
      name: 'Food',
      amount: 100,
      startDate: '2026-12-01',
      ...SENT,
    });
    expect(tx.budget.create.mock.calls[0][0].data).toMatchObject(SENT);
  });

  it('drops it on a plaintext rename and replaces it with a new one', async () => {
    await service.update('a1', 'b1', { name: 'Fuel' });
    expect(tx.budget.update.mock.calls[0][0].data).toMatchObject(CLEARED);

    const next = { encryptedPayload: 'next', encryptionKeyVersion: 2 };
    await service.update('a1', 'b1', { name: 'Fuel', ...next });
    expect(tx.budget.update.mock.calls[1][0].data).toMatchObject(next);
  });
});

describe('categories', () => {
  const row = { id: 'c1', accountId: 'a1', name: 'Food', type: 'expense', ...SENT };
  const prisma = {
    category: {
      findFirst: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue(row),
      update: jest.fn().mockResolvedValue(row),
    },
  };
  const service = new CategoriesService(prisma as never, embedding as never, cache as never);

  it('stores the ciphertext on create', async () => {
    prisma.category.findFirst.mockResolvedValue(null);
    await service.create('a1', 'u1', { name: 'Food', type: 'expense', ...SENT });
    expect(prisma.category.create.mock.calls[0][0].data).toMatchObject(SENT);
  });

  it('never writes a ciphertext onto a system row', async () => {
    prisma.category.update.mockClear();
    prisma.category.findFirst.mockResolvedValueOnce({ ...row, accountId: null, encryptedPayload: null });
    await service.update('a1', 'c1', { color: '#000000', ...SENT });
    expect(prisma.category.update.mock.calls[0][0].data).not.toHaveProperty('encryptedPayload');
    prisma.category.update.mockClear();
  });

  it('drops it on a plaintext rename', async () => {
    prisma.category.findFirst.mockResolvedValueOnce(row).mockResolvedValueOnce(null);
    await service.update('a1', 'c1', { name: 'Fuel' });
    expect(prisma.category.update.mock.calls[0][0].data).toMatchObject(CLEARED);
  });
});

describe('wallet', () => {
  const upsert = jest.fn().mockResolvedValue({ id: 'w1' });
  const service = new WalletService({ walletBalance: { upsert } } as never);

  it('stores the ciphertext, and drops it when the next write carries none', async () => {
    await service.setBalance('a1', 'u1', { currencyCode: 'PLN', initialAmount: 0, ...SENT });
    expect(upsert.mock.calls[0][0].create).toMatchObject(SENT);
    expect(upsert.mock.calls[0][0].update).toMatchObject(SENT);

    await service.setBalance('a1', 'u1', { currencyCode: 'PLN', initialAmount: 0 });
    expect(upsert.mock.calls[1][0].update).toMatchObject(CLEARED);
  });
});
