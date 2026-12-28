jest.mock('react-native-mmkv', () => {
  const data = new Map<string, string>();
  return {
    MMKV: jest.fn(() => ({
      getString: (k: string) => data.get(k),
      set: (k: string, v: string) => data.set(k, v),
      clearAll: () => data.clear(),
    })),
  };
});
jest.mock('@/features/receiptQueue/queueFiles', () => ({
  saveQueueFiles: jest.fn(async (id: string, uris: string[]) => uris.map((_, i) => `${id}-${i}.jpg`)),
  deleteQueueFiles: jest.fn(async () => {}),
}));

import { useReceiptQueueStore } from '../receiptQueueStore';
import { deleteQueueFiles, saveQueueFiles } from '@/features/receiptQueue/queueFiles';
import { MAX_QUEUED_RECEIPTS } from '@/features/receiptQueue/receiptQueue';

const input = { userId: 'u1', accountId: 'a1', uris: ['file:///one.jpg', 'file:///two.jpg'] };
const store = () => useReceiptQueueStore.getState();

beforeEach(() => {
  store().clearUser('u1');
  store().clearUser('u2');
  jest.clearAllMocks();
});

it('keeps every part of a receipt', async () => {
  await expect(store().add(input)).resolves.toBe('saved');
  expect(store().items).toHaveLength(1);
  expect(store().items[0].files).toHaveLength(2);
});

it('removes the item and its photos', async () => {
  await store().add(input);
  const { id, files } = store().items[0];
  store().remove(id);
  expect(store().items).toEqual([]);
  expect(deleteQueueFiles).toHaveBeenCalledWith(files);
});

it('lists nothing when the photo could not be copied', async () => {
  (saveQueueFiles as jest.Mock).mockRejectedValueOnce(new Error('disk full'));
  jest.spyOn(console, 'warn').mockImplementationOnce(() => {});
  await expect(store().add(input)).resolves.toBe('failed');
  expect(store().items).toEqual([]);
});

it('refuses past the cap', async () => {
  for (let i = 0; i < MAX_QUEUED_RECEIPTS; i++) await store().add(input);
  await expect(store().add(input)).resolves.toBe('full');
  expect(store().items).toHaveLength(MAX_QUEUED_RECEIPTS);
});

it('clears one user and leaves the other', async () => {
  await store().add(input);
  await store().add({ ...input, userId: 'u2' });
  store().clearUser('u1');
  expect(store().items.map((i) => i.userId)).toEqual(['u2']);
});

it('counts the cap per user', async () => {
  for (let i = 0; i < MAX_QUEUED_RECEIPTS; i++) await store().add(input);
  await expect(store().add({ ...input, userId: 'u2' })).resolves.toBe('saved');
});
