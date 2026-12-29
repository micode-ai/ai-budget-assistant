jest.mock('react-native-mmkv', () => {
  const store = new Map<string, string>();
  return {
    MMKV: jest.fn().mockImplementation(() => ({
      getString: (k: string) => store.get(k),
      set: (k: string, v: string) => store.set(k, v),
      delete: (k: string) => store.delete(k),
      clearAll: () => store.clear(),
    })),
  };
});

import { useExpenseDraftStore, expenseDraftScopeKey } from '@/stores/expenseDraftStore';
import { changesSignature, EXPENSE_DRAFT_TTL_MS, type ExpenseDraftValues } from '../expenseDraft';
import { createExpenseDraftSession } from '../expenseDraftSession';

const blank: ExpenseDraftValues = {
  amount: '',
  tipText: '',
  payMethod: null,
  payCard: '',
  description: '',
  merchant: '',
  categoryId: '',
  tagIds: [],
  projectId: null,
  currencyCode: 'PLN',
  date: '2026-12-22T10:00:00.000Z',
  isPrivate: false,
  privateUntil: null,
  isRecurring: false,
  recurringPeriod: 'monthly',
  isDebt: false,
  debtContactName: '',
  debtDueDate: null,
  splits: [],
  splitType: 'equal',
  shares: [],
  excludedMemberIds: [],
  location: null,
  childIds: [],
};
const typed = { ...blank, amount: '12.50', description: 'Coffee' };
const KEY = 'u1:a1';
const read = () => useExpenseDraftStore.getState().read(KEY);
const open = (over: Partial<Parameters<typeof createExpenseDraftSession>[0]> = {}) =>
  createExpenseDraftSession({ resumed: false, keepUntouched: false, prefill: {}, ...over });

beforeEach(() => useExpenseDraftStore.getState().clearAll());
afterEach(() => jest.restoreAllMocks());

describe('expense draft session', () => {
  it('writes nothing for an untouched form or a currency-only change', () => {
    const s = open();
    s.update(KEY, blank);
    s.update(KEY, { ...blank, currencyCode: 'EUR' });
    expect(read()).toBeNull();
  });

  it('keeps a pet picked alone, and a place only when it was set by hand', () => {
    const s = open();
    s.update(KEY, blank);
    s.update(KEY, { ...blank, amount: '5', location: null });
    s.update(KEY, { ...blank, pet: { petId: 'p1', kind: 'vet' } });
    expect(read()?.values.pet).toEqual({ petId: 'p1', kind: 'vet' });
    const gps = { lat: 1, lng: 2 };
    expect(changesSignature({ ...typed, location: gps })).toBe(changesSignature(typed));
    expect(changesSignature({ ...typed, location: gps, placeTouched: true })).not.toBe(changesSignature(typed));
  });

  it('keeps what was typed, and a failed save (no release) leaves it', () => {
    const s = open();
    s.update(KEY, blank);
    s.update(KEY, typed);
    expect(read()?.values).toMatchObject({ amount: '12.50', description: 'Coffee' });
  });

  it('removes the draft on release and writes nothing afterwards', () => {
    const s = open();
    s.update(KEY, blank);
    s.update(KEY, typed);
    s.release();
    s.update(KEY, { ...typed, amount: '13' });
    expect(read()).toBeNull();
  });

  it('removes its own draft when the fields are emptied again', () => {
    const s = open();
    s.update(KEY, blank);
    s.update(KEY, typed);
    s.update(KEY, blank);
    expect(read()).toBeNull();
  });

  it('puts an older draft back when the expense that replaced it is saved', () => {
    const first = open();
    first.update(KEY, blank);
    first.update(KEY, typed);

    const second = open();
    second.update(KEY, blank);
    second.update(KEY, { ...blank, amount: '3' });
    expect(read()?.values.amount).toBe('3');
    second.release();
    expect(read()?.values.amount).toBe('12.50');
  });

  it('saving an untouched form leaves a waiting draft alone', () => {
    const first = open();
    first.update(KEY, blank);
    first.update(KEY, typed);

    const prefilled = open({ prefill: { amount: '5' } });
    prefilled.update(KEY, { ...blank, amount: '5' });
    prefilled.release();
    expect(read()?.values.amount).toBe('12.50');
  });

  it('a resumed draft is not rewritten until changed, and goes on save', () => {
    const first = open();
    first.update(KEY, blank);
    first.update(KEY, typed);
    const savedAt = read()!.savedAt;

    const again = open({ resumed: true });
    jest.spyOn(Date, 'now').mockReturnValue(savedAt + 1000);
    again.update(KEY, typed);
    expect(read()?.savedAt).toBe(savedAt);
    again.release();
    expect(read()).toBeNull();
  });

  it('keeps an untouched scan hand-off', () => {
    const s = open({ keepUntouched: true, prefill: { fromScan: '1' } });
    s.update(KEY, typed);
    expect(read()).not.toBeNull();
  });

  it('stores a member taken out of an equal split, and the latest shares', () => {
    const s = open();
    const both = { ...typed, shares: [{ userId: 'a', value: 6.25 }, { userId: 'b', value: 6.25 }] };
    s.update(KEY, blank);
    s.update(KEY, typed);
    s.update(KEY, both);
    expect(read()?.values.shares).toHaveLength(2);
    s.update(KEY, { ...typed, shares: [{ userId: 'a', value: 12.5 }], excludedMemberIds: ['b'] });
    expect(read()?.values.shares).toEqual([{ userId: 'a', value: 12.5 }]);
  });

  it('does not treat an arriving location as a change', () => {
    const s = open({ prefill: { amount: '5' } });
    s.update(KEY, { ...blank, amount: '5' });
    s.update(KEY, { ...blank, amount: '5', location: { lat: 52, lng: 21 } });
    expect(read()).toBeNull();
  });

  it('never writes into a second scope', () => {
    const s = open();
    s.update(KEY, blank);
    s.update('u1:a2', typed);
    expect(useExpenseDraftStore.getState().read('u1:a2')).toBeNull();
  });
});

describe('expense draft store', () => {
  it('expires after seven days', () => {
    useExpenseDraftStore.getState().write(KEY, { savedAt: Date.now() - EXPENSE_DRAFT_TTL_MS, prefill: {}, values: typed });
    useExpenseDraftStore.getState().setScope(KEY);
    expect(useExpenseDraftStore.getState().draft).toBeNull();
  });

  it('clearAll drops every scope', () => {
    useExpenseDraftStore.getState().write(KEY, { savedAt: Date.now(), prefill: {}, values: typed });
    useExpenseDraftStore.getState().clearAll();
    expect(read()).toBeNull();
  });

  it('has no scope without a user and an account', () => {
    expect(expenseDraftScopeKey('u1', null)).toBeNull();
    expect(expenseDraftScopeKey(undefined, 'a1')).toBeNull();
  });
});
