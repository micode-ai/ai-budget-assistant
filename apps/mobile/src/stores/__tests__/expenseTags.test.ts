/** Tags of an existing expense: an edit, an offline removal, and taking the server's set. */
import { Platform } from 'react-native';
import type { Expense } from '@budget/shared-types';
import * as repo from '@/db/tagRepository';
import { api } from '@/services/api';
import { adoptServerTags, resendRemovedTags, saveExpenseTags, serverTagIds, settleRemovedTags } from '../expenseTags';

jest.mock('@/db/tagRepository', () => ({
  deleteExpenseTags: jest.fn().mockResolvedValue(undefined),
  forgetRemovedTags: jest.fn().mockResolvedValue(undefined),
  getRemovedTagIds: jest.fn().mockResolvedValue([]),
  getTagsForExpense: jest.fn().mockResolvedValue([]),
  insertExpenseTag: jest.fn().mockResolvedValue(undefined),
  removeExpenseTag: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('@/services/api', () => ({ api: { updateExpense: jest.fn().mockResolvedValue({}) } }));

const db = repo as jest.Mocked<typeof repo>;
const row = { id: 'e1' } as Expense;
const realOS = Platform.OS;
const setOS = (os: string) => { (Platform as { OS: string }).OS = os; };
const link = (id: string, clientId?: string) => ({ id: `l-${id}`, tagId: id, tag: { id, clientId } });

beforeEach(() => jest.clearAllMocks());
afterEach(async () => { await settleRemovedTags('e1'); setOS(realOS); });

it('names a tag by the id this device gave it', () => {
  expect(serverTagIds([link('s1', 'local-1'), link('s2'), { ...link('s3'), isDeleted: true }])).toEqual(['local-1', 's2']);
  expect(serverTagIds(undefined)).toBeUndefined();
});

it('writes only what an edit changed', async () => {
  db.getTagsForExpense.mockResolvedValueOnce([{ id: 'a' }, { id: 'b' }] as never);
  await saveExpenseTags('e1', ['b', 'c']);
  expect(db.removeExpenseTag.mock.calls).toEqual([['e1', 'a']]);
  expect(db.insertExpenseTag.mock.calls.map(([l]) => l.tagId)).toEqual(['c']);
});

it('sends an offline removal the create-upsert cannot carry, and keeps the rest', async () => {
  db.getRemovedTagIds.mockResolvedValueOnce(['a']);
  await resendRemovedTags(row, { expenseTags: [link('a'), link('b')] });
  expect(api.updateExpense).toHaveBeenCalledWith('e1', { tagIds: ['b'] });
  expect(db.forgetRemovedTags).toHaveBeenCalledWith('e1');
});

it('keeps the removal for the next try when sending it fails', async () => {
  db.getRemovedTagIds.mockResolvedValueOnce(['a']);
  (api.updateExpense as jest.Mock).mockRejectedValueOnce(new Error('offline'));
  await expect(resendRemovedTags(row, { expenseTags: [link('a')] })).rejects.toThrow('offline');
  expect(db.forgetRemovedTags).not.toHaveBeenCalled();
});

it('remembers a removal on web, where there is no SQLite', async () => {
  setOS('web');
  await saveExpenseTags('e1', ['b'], ['a', 'b']);
  await resendRemovedTags(row, { expenseTags: [link('a'), link('b')] });
  expect(api.updateExpense).toHaveBeenCalledWith('e1', { tagIds: ['b'] });
});

it('takes the server set when it differs, and writes nothing when it does not', async () => {
  await adoptServerTags('e1', [link('a')], new Set(['a']));
  await adoptServerTags('e1', undefined, new Set(['a']));
  expect(db.deleteExpenseTags).not.toHaveBeenCalled();
  await adoptServerTags('e1', [], new Set(['a']));
  expect(db.deleteExpenseTags).toHaveBeenCalledWith('e1');
  expect(db.insertExpenseTag).not.toHaveBeenCalled();
});
