/**
 * On an account with tier 1 encryption, no create, retry or edit may carry the
 * readable value of an encrypted field beside its ciphertext. Runs the real
 * stores and the real encryption; only the server and the key store are faked.
 */
import { webcrypto } from 'crypto';
import { useAccountStore } from '../accountStore';
import { useAuthStore } from '../authStore';
import { useBudgetStore } from '../budgetStore';
import { useCategoryStore } from '../categoryStore';
import { useExpenseStore } from '../expenseStore';
import { useIncomeStore } from '../incomeStore';
import { useProjectStore } from '../projectStore';
import { useTagStore } from '../tagStore';
import { useWalletStore } from '../walletStore';
import { useEncryptionPromptStore } from '../encryptionPromptStore';
import { clearTierCache, maybeDecrypt, maybeEncrypt } from '../../services/encryptionHelper';

if (!globalThis.crypto) {
  // @ts-ignore - polyfill for test environment
  globalThis.crypto = webcrypto;
}

jest.mock('../../db/entityQueueRepository');
jest.mock('../../services/crypto', () => jest.requireActual('../../services/crypto.web'));

const mockKey = { key: new Uint8Array(32).fill(7), keyVersion: 1 };
let mockUnlocked = true;

jest.mock('../encryptionStore', () => ({
  useEncryptionStore: {
    getState: () => ({
      isUnlocked: mockUnlocked,
      getAccountKey: () => (mockUnlocked ? mockKey : null),
      getAccountTier: async () => mockTier,
      fetchAccountKey: async () => undefined,
    }),
  },
}));

jest.mock('expo-crypto', () => ({
  ...jest.requireActual('expo-crypto'),
  randomUUID: () => require('crypto').randomUUID(),
}));

// Loads the auth store through a dynamic import, which Jest cannot run.
jest.mock('../exchangeRateStore', () => ({
  useExchangeRateStore: { getState: () => ({ rates: {}, convert: (n: number) => n }), subscribe: () => () => {} },
}));

let mockTier = 1;
let mockHoldsKey = true;
/** What the server holds for `getExpense` / `getIncome`; null = 404, 'offline' = no answer. */
let mockStored: unknown = null;
const mockCalls: { method: string; args: unknown[] }[] = [];

jest.mock('../../services/api', () => {
  const methods: Record<string, unknown> = {};
  return {
    api: new Proxy(methods, {
      get: (target, method: string) =>
        (target[method] ??= (...args: unknown[]) => {
          mockCalls?.push({ method, args });
          if (method === 'getAccountEncryptionStatus') return mockTier < 0 ? Promise.reject(new TypeError('Network request failed')) : Promise.resolve({ encryptionTier: mockTier });
          if (method === 'getAccountEncryptionKey') return mockHoldsKey ? Promise.resolve({}) : Promise.reject(Object.assign(new Error('none'), { status: 404 }));
          if (method === 'getExpense' || method === 'getIncome') {
            if (mockStored === 'offline') return Promise.reject(new TypeError('Network request failed'));
            return mockStored ? Promise.resolve(mockStored) : Promise.reject(Object.assign(new Error('gone'), { status: 404 }));
          }
          if (method.startsWith('get')) return Promise.resolve([]);
          // The server echoes a created row back under its own id.
          const body = typeof args[0] === 'object' ? (args[0] as object) : {};
          const now = new Date().toISOString();
          return Promise.resolve({ ...body, id: 'srv-1', accountId: 'acc-1', createdAt: now, updatedAt: now });
        }),
    }),
  };
});

const ACC = 'acc-1';
const EXPENSE_TEXT = {
  description: 'SECRET-description',
  notes: 'SECRET-notes',
  merchant: 'SECRET-merchant',
  debtContactName: 'SECRET-contact',
};

const flush = () => new Promise((resolve) => setTimeout(resolve, 50));

/** Every write of `method`: at least one happened, encrypted, with nothing readable. */
async function expectSealed(method: string) {
  await flush();
  const calls = mockCalls.filter((c) => c.method === method);
  expect(calls.length).toBeGreaterThan(0);
  for (const call of calls) {
    const text = JSON.stringify(call.args);
    expect(text).not.toContain('SECRET');
    expect(text).toContain('encryptedPayload');
  }
}

beforeEach(() => {
  mockCalls.length = 0;
  mockUnlocked = true;
  mockTier = 1;
  mockHoldsKey = true;
  useEncryptionPromptStore.getState().setHostMounted(false);
  mockStored = null;
  clearTierCache();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
  useAccountStore.setState({ currentAccountId: ACC, canEdit: () => true } as never);
  useAuthStore.setState({ user: { id: 'u-1' } } as never);
});

const base = () => ({
  id: 'row-1',
  localId: 'row-1',
  accountId: ACC,
  currencyCode: 'PLN',
  date: new Date('2026-01-01T00:00:00.000Z'),
  createdAt: new Date(),
  updatedAt: new Date(),
  syncStatus: 'pending',
  syncVersion: 0,
  isDeleted: false,
  source: 'manual',
});

const location = { lat: 1, lng: 2, name: 'SECRET-place' };

describe('expenses', () => {
  test('create', async () => {
    await useExpenseStore.getState().addExpense({ ...base(), amount: 5, location, ...EXPENSE_TEXT } as never);
    await expectSealed('createExpense');
  });

  test('retry of a pending row', async () => {
    useExpenseStore.setState({ expenses: [{ ...base(), amount: 5, location, ...EXPENSE_TEXT }] } as never);
    await useExpenseStore.getState().syncPendingExpenses();
    await expectSealed('createExpense');
  });

  test('edit', async () => {
    useExpenseStore.setState({ expenses: [{ ...base(), amount: 5, location, ...EXPENSE_TEXT }] } as never);
    useExpenseStore.getState().updateExpense('row-1', { notes: 'SECRET-edited', location });
    await expectSealed('updateExpense');
  });
});

describe('incomes', () => {
  test('create', async () => {
    await useIncomeStore.getState().addIncome({ ...base(), amount: 5, ...EXPENSE_TEXT, merchant: undefined } as never);
    await expectSealed('createIncome');
  });

  test('retry of a pending row', async () => {
    useIncomeStore.setState({ incomes: [{ ...base(), amount: 5, ...EXPENSE_TEXT, merchant: undefined }] } as never);
    await useIncomeStore.getState().syncPendingIncomes();
    await expectSealed('createIncome');
  });

  test('edit', async () => {
    useIncomeStore.setState({ incomes: [{ ...base(), amount: 5, description: 'SECRET-old' }] } as never);
    useIncomeStore.getState().updateIncome('row-1', { description: 'SECRET-new' });
    await expectSealed('updateIncome');
  });
});

describe('entities with a required name', () => {
  test('tag create and edit', async () => {
    const tag = await useTagStore.getState().createTag('SECRET-tag');
    await expectSealed('createTag');
    await useTagStore.getState().updateTag(tag.id, { name: 'SECRET-renamed' });
    await expectSealed('updateTag');
    const sent = mockCalls.find((c) => c.method === 'createTag')!.args[0] as { name: string };
    expect(sent.name).toMatch(/^enc:/);
    expect(sent.name.length).toBeLessThanOrEqual(30);
  });

  test('project create and edit', async () => {
    const project = await useProjectStore
      .getState()
      .createProject({ name: 'SECRET-project', description: 'SECRET-about' } as never);
    await expectSealed('createProject');
    await useProjectStore.getState().updateProject(project.id, { name: 'SECRET-renamed' });
    await expectSealed('updateProject');
  });

  test('category create and edit', async () => {
    const category = await useCategoryStore
      .getState()
      .createCategory('SECRET-category', 'expense', 'star', '#000000');
    await expectSealed('createCategory');
    await useCategoryStore.getState().updateCategory(category.id, { name: 'SECRET-renamed' });
    await expectSealed('updateCategory');
  });

  test('budget create, naming its private category by id only', async () => {
    useCategoryStore.setState({
      categories: [{ id: 'cat-1', accountId: ACC, name: 'SECRET-category', type: 'expense' }],
    } as never);
    useBudgetStore.getState().addBudget({
      name: 'SECRET-budget',
      amount: 100,
      currencyCode: 'PLN',
      period: 'monthly',
      startDate: new Date(),
      categoryAllocations: [{ categoryId: 'cat-1', amount: 10 }],
    } as never);
    await expectSealed('createBudget');
  });

  test('currency exchange create', async () => {
    useWalletStore.getState().addExchange({
      fromCurrency: 'PLN',
      toCurrency: 'EUR',
      fromAmount: 4,
      toAmount: 1,
      exchangeRate: 0.25,
      date: new Date(),
      notes: 'SECRET-notes',
    } as never);
    await expectSealed('createCurrencyExchange');
  });
});

test('wallet balance edit', async () => {
  useWalletStore.setState({ walletBalances: [{ ...base(), userId: 'u-1', initialAmount: 1 }] } as never);
  useWalletStore.getState().updateInitialBalance('row-1', 9);
  await flush();
  // No tier 1 field on a balance: the amount goes as it is.
  expect(mockCalls.find((c) => c.method === 'setWalletBalance')!.args[0]).toMatchObject({ initialAmount: 9 });
});

describe('a locked device', () => {
  const addSecret = () =>
    useExpenseStore.getState().addExpense({ ...base(), amount: 5, location, ...EXPENSE_TEXT } as never);
  const writes = () => mockCalls.filter((c) => !c.method.startsWith('get') && c.method !== 'checkAchievements');

  test.each([
    ['create', () => addSecret()],
    ['retry', () => {
      useExpenseStore.setState({ expenses: [{ ...base(), amount: 5, ...EXPENSE_TEXT }] } as never);
      return useExpenseStore.getState().syncPendingExpenses();
    }],
    ['edit', () => {
      useExpenseStore.setState({ expenses: [{ ...base(), amount: 5, ...EXPENSE_TEXT }] } as never);
      return useExpenseStore.getState().updateExpense('row-1', { notes: 'SECRET-edited' });
    }],
    ['budget', () => useBudgetStore.getState().addBudget({ name: 'SECRET', amount: 1, currencyCode: 'PLN', period: 'monthly', startDate: new Date() } as never)],
  ])('sends nothing on %s', async (_name, write) => {
    mockUnlocked = false;
    await write();
    await flush();
    expect(writes()).toEqual([]);
  });

  test('a held expense stays pending', async () => {
    mockUnlocked = false;
    useExpenseStore.setState({ expenses: [] } as never);
    await addSecret();
    await flush();
    expect(useExpenseStore.getState().expenses[0].syncStatus).toBe('pending');
  });

  test('asks for the passphrase and sends the change sealed after the unlock', async () => {
    mockUnlocked = false;
    useEncryptionPromptStore.getState().setHostMounted(true);
    await addSecret();
    await flush();
    expect(useEncryptionPromptStore.getState().visible).toBe(true);
    expect(writes()).toEqual([]);
    mockUnlocked = true;
    useEncryptionPromptStore.getState().unlocked();
    await expectSealed('createExpense');
  });

  test('an unknown tier sends nothing', async () => {
    mockTier = -1;
    await addSecret();
    await flush();
    expect(writes()).toEqual([]);
  });

  test('a member who was never given a key still saves', async () => {
    mockUnlocked = false;
    mockHoldsKey = false;
    await addSecret();
    await flush();
    expect(writes().map((c) => c.method)).toContain('createExpense');
  });

  test('keeps its readable values when it pulls an encrypted row', async () => {
    const { payload, encryptedPayload } = await maybeEncrypt('expense', { description: 'SECRET-d' }, ACC);
    mockUnlocked = false;
    const pulled = await maybeDecrypt('expense', { ...payload, encryptedPayload, amount: 5 }, ACC, {
      description: 'kept locally',
      amount: 1,
    });
    expect(pulled.description).toBe('kept locally');
    expect(pulled.amount).toBe(5);
  });
});

describe('a row pulled while the device was locked (ABA-1064)', () => {
  const REAL = { description: 'real description', notes: 'real notes', amount: 42, locationName: 'real place' };
  const masked = () => ({ ...base(), syncStatus: 'synced', amount: 0 });

  beforeEach(async () => {
    mockTier = 2;
    const { payload, encryptedPayload } = await maybeEncrypt('expense', REAL, ACC);
    mockStored = { ...payload, id: 'srv-1', accountId: ACC, encryptedPayload };
  });

  async function sealed(method: string) {
    await flush();
    const call = mockCalls.find((c) => c.method === method)!;
    const body = call.args.find((a) => typeof a === 'object') as { encryptedPayload: string };
    return maybeDecrypt('expense', { encryptedPayload: body.encryptedPayload }, ACC);
  }

  test('an edit keeps the values the device never opened', async () => {
    useExpenseStore.setState({ expenses: [{ ...masked(), id: 'locked-1' }] } as never);
    // The edit form sends its blank fields along.
    useExpenseStore.getState().updateExpense('locked-1', { notes: 'edited', description: '' });
    expect(await sealed('updateExpense')).toMatchObject({ ...REAL, notes: 'edited' });
  });

  test('a location edit does not bring back the old place', async () => {
    useExpenseStore.setState({ expenses: [{ ...masked(), id: 'locked-2' }] } as never);
    useExpenseStore.getState().updateExpense('locked-2', { location: { lat: 1, lng: 2 } });
    const sent = await sealed('updateExpense');
    expect(sent).toMatchObject({ amount: 42, description: REAL.description, locationLat: 1 });
    expect(sent.locationName).toBeUndefined();
  });

  test('a retry keeps them too', async () => {
    useExpenseStore.setState({ expenses: [{ ...masked(), id: 'locked-3', syncStatus: 'pending', notes: 'edited' }] } as never);
    await useExpenseStore.getState().syncPendingExpenses();
    expect(await sealed('createExpense')).toMatchObject({ ...REAL, notes: 'edited' });
  });

  test('nothing is sent when the server cannot be asked', async () => {
    mockStored = 'offline';
    useExpenseStore.setState({ expenses: [{ ...masked(), id: 'locked-4' }] } as never);
    useExpenseStore.getState().updateExpense('locked-4', { notes: 'edited' });
    await flush();
    expect(mockCalls.some((c) => c.method === 'updateExpense')).toBe(false);
  });
});
