// The photo push of shoppingListSync.ts: what is retried, what is dropped, and in what order.
// Relative mock paths, as in shoppingListStore.test.ts.
jest.mock('../../db/client', () => ({ executeSql: jest.fn(), withTransaction: jest.fn((t: () => Promise<void>) => t()) }));
jest.mock('../../db/shoppingListRepository', () => ({
  getAllShoppingLists: jest.fn().mockResolvedValue([]),
  upsertShoppingList: jest.fn(),
  deleteShoppingList: jest.fn(),
  getPendingShoppingLists: jest.fn().mockResolvedValue([]),
  markShoppingListSynced: jest.fn(),
  getShoppingListCreatedAtMap: jest.fn().mockResolvedValue(new Map()),
}));
jest.mock('../../db/shoppingListItemRepository', () => ({
  getItemsForList: jest.fn().mockResolvedValue([]),
  upsertShoppingListItem: jest.fn(),
  softDeleteShoppingListItem: jest.fn(),
  getPendingShoppingListItems: jest.fn().mockResolvedValue([]),
  markShoppingListItemSynced: jest.fn(),
  getShoppingListItemCreatedAtMap: jest.fn().mockResolvedValue(new Map()),
  getShoppingListItemPhotoKeys: jest.fn().mockResolvedValue(new Set(['k1'])),
  markShoppingListItemPhotoPushed: jest.fn(),
  dropShoppingListItemPhoto: jest.fn(),
}));
jest.mock('../../features/shopping-list/itemPhotoFiles', () => ({ readItemPhoto: jest.fn(), pruneItemPhotos: jest.fn() }));
jest.mock('../../services/api', () => ({
  api: {
    getLists: jest.fn().mockResolvedValue([]),
    addItem: jest.fn().mockResolvedValue({}),
    updateItem: jest.fn().mockResolvedValue({}),
    setItemPhoto: jest.fn().mockResolvedValue({}),
    deleteItemPhoto: jest.fn().mockResolvedValue(undefined),
  },
}));
jest.mock('../accountStore', () => ({ useAccountStore: { getState: () => ({ currentAccountId: 'acc-1' }) } }));

import { api } from '../../services/api';
import * as repo from '../../db/shoppingListItemRepository';
import { pruneItemPhotos, readItemPhoto } from '../../features/shopping-list/itemPhotoFiles';
import { pullAndMergeShoppingLists, pushItemPhoto } from '../shoppingListSync';

const read = readItemPhoto as jest.Mock;
const setPhoto = api.setItemPhoto as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  read.mockResolvedValue('BASE64');
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('pushItemPhoto', () => {
  it('sends the file and marks the photo pushed', async () => {
    await expect(pushItemPhoto('i1', 'k1')).resolves.toBe(true);
    expect(setPhoto).toHaveBeenCalledWith('i1', { photoKey: 'k1', imageBase64: 'BASE64' });
    expect(repo.markShoppingListItemPhotoPushed).toHaveBeenCalledWith('i1', 'k1');
  });

  it('a removal deletes it on the server', async () => {
    await pushItemPhoto('i1', null);
    expect(api.deleteItemPhoto).toHaveBeenCalledWith('i1');
    expect(repo.markShoppingListItemPhotoPushed).toHaveBeenCalledWith('i1', null);
  });

  it('no connection keeps the photo for the next sync', async () => {
    setPhoto.mockRejectedValueOnce(new TypeError('Network request failed'));
    await expect(pushItemPhoto('i1', 'k1')).rejects.toThrow('Network');
    expect(repo.dropShoppingListItemPhoto).not.toHaveBeenCalled();
    expect(repo.markShoppingListItemPhotoPushed).not.toHaveBeenCalled();
  });

  it('404 keeps the photo while the item is not on the server yet, and drops it once it was', async () => {
    const notFound = Object.assign(new Error('Item not found'), { status: 404 });
    setPhoto.mockRejectedValueOnce(notFound).mockRejectedValueOnce(notFound);
    await expect(pushItemPhoto('i1', 'k1')).rejects.toBe(notFound);
    expect(repo.dropShoppingListItemPhoto).not.toHaveBeenCalled();
    await expect(pushItemPhoto('i1', 'k1', true)).resolves.toBe(false);
    expect(repo.dropShoppingListItemPhoto).toHaveBeenCalledWith('i1', 'k1');
  });

  it('a refused or lost photo is dropped, so the item itself keeps syncing', async () => {
    setPhoto.mockRejectedValueOnce(Object.assign(new Error('photo_encrypted'), { status: 409 }));
    await expect(pushItemPhoto('i1', 'k1')).resolves.toBe(false);
    read.mockResolvedValueOnce(null);
    await expect(pushItemPhoto('i2', 'k2')).resolves.toBe(false);
    expect((repo.dropShoppingListItemPhoto as jest.Mock).mock.calls).toEqual([['i1', 'k1'], ['i2', 'k2']]);
  });
});

describe('the pending sweep', () => {
  const pending = { id: 'i1', clientId: 'i1', shoppingListId: 'l1', rawLabel: 'Lamp', quantity: 1, linkUrl: 'https://s.pl/1', photoKey: 'k1', photoPending: true, linkPending: true, isDeleted: false };

  it('sends the link and the photo before the item counts as synced', async () => {
    (repo.getPendingShoppingListItems as jest.Mock).mockResolvedValueOnce([pending]);
    await pullAndMergeShoppingLists('acc-1', jest.fn());
    expect(api.addItem).toHaveBeenCalledWith('l1', expect.objectContaining({ linkUrl: 'https://s.pl/1' }));
    expect(api.updateItem).toHaveBeenCalledWith('i1', expect.objectContaining({ linkUrl: 'https://s.pl/1' }));
    expect(setPhoto.mock.invocationCallOrder[0]).toBeGreaterThan((api.addItem as jest.Mock).mock.invocationCallOrder[0]);
    expect(setPhoto.mock.invocationCallOrder[0]).toBeLessThan((repo.markShoppingListItemSynced as jest.Mock).mock.invocationCallOrder[0]);
    expect(pruneItemPhotos).toHaveBeenCalledWith(new Set(['k1']));
  });

  it('a row pending for something else does not touch the link another member added', async () => {
    (repo.getPendingShoppingListItems as jest.Mock).mockResolvedValueOnce([{ ...pending, linkUrl: null, linkPending: false, photoPending: false }]);
    await pullAndMergeShoppingLists('acc-1', jest.fn());
    expect((api.updateItem as jest.Mock).mock.calls[0][1].linkUrl).toBeUndefined();
  });

  it('an unsent photo leaves the item pending', async () => {
    setPhoto.mockRejectedValueOnce(new TypeError('Network request failed'));
    (repo.getPendingShoppingListItems as jest.Mock).mockResolvedValueOnce([pending]);
    await pullAndMergeShoppingLists('acc-1', jest.fn()).catch(() => {});
    expect(repo.markShoppingListItemSynced).not.toHaveBeenCalled();
  });
});
