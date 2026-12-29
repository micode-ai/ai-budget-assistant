jest.mock('../../common/utils/fetch-public-file', () => ({
  ...jest.requireActual('../../common/utils/fetch-public-file'),
  fetchPublicFile: jest.fn(),
}));

import { fetchPublicFile, PublicFetchError } from '../../common/utils/fetch-public-file';
import { addPublicShoppingItems, createPublicShoppingList, PHOTOS_PER_ADD_MAX, updatePublicShoppingItem } from './public-shopping-write';

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(20)]);
const fetchMock = fetchPublicFile as jest.Mock;
const ctx = { accountId: 'a1', userId: 'u1' };

let shopping: any;
let photos: any;
let prisma: any;

beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue(JPEG);
  let n = 0;
  shopping = {
    resolveOrCreateDefaultForAdd: jest.fn(async () => ({ id: 'l1' })),
    createList: jest.fn(async () => ({ id: 'l1' })),
    addItem: jest.fn(async () => ({ id: `i${++n}`, shoppingListId: 'l1', photoKey: null })),
    updateItem: jest.fn(async () => ({ id: 'i1', rawLabel: 'Lamp', quantity: 1, unitPrice: null, note: null, linkUrl: 'https://s.pl/1', photoKey: 'old', isChecked: false })),
  };
  photos = { set: jest.fn(async () => ({ photoKey: 'k' })), remove: jest.fn() };
  prisma = {
    shoppingList: { findFirst: jest.fn(async () => ({ id: 'l1', name: 'Home', isDefault: false, isArchived: false, budgetCap: null })) },
    shoppingListItem: { findMany: jest.fn(async () => []) },
  };
});

describe('createPublicShoppingList', () => {
  it('derives the same clientId from the same key, whatever its case', async () => {
    const key = 'B7E3C1A9-4F2D-4E8B-9A6C-0D5F7E1B3A24';
    await createPublicShoppingList(shopping, prisma, ctx, 'Home', key);
    await createPublicShoppingList(shopping, prisma, ctx, 'Home', key.toLowerCase());
    await createPublicShoppingList(shopping, prisma, ctx, 'Home', undefined);
    const [a, b, c] = shopping.createList.mock.calls.map((x: any[]) => x[2].clientId);
    expect(a).toBe(b);
    expect(c).not.toBe(a);
    expect(shopping.createList.mock.calls[0]).toEqual(['a1', 'u1', { clientId: a, name: 'Home' }]);
  });
});

describe('addPublicShoppingItems', () => {
  const add = (items: any[]) => addPublicShoppingItems(shopping, photos, prisma, ctx, undefined, undefined, items);

  it('passes the link and stores the downloaded photo', async () => {
    const { photosFailed } = await add([{ label: 'Lamp', link: 'https://s.pl/1', photo_url: 'https://s.pl/1.jpg' }]);
    expect(shopping.addItem.mock.calls[0][3]).toMatchObject({ rawLabel: 'Lamp', linkUrl: 'https://s.pl/1' });
    expect(photos.set).toHaveBeenCalledWith('a1', 'i1', expect.any(String), { data: JPEG, mimeType: 'image/jpeg' });
    expect(photosFailed).toEqual([]);
  });

  it('a photo that cannot be used costs only the photo and is named', async () => {
    fetchMock.mockRejectedValueOnce(new PublicFetchError('url_blocked')).mockResolvedValueOnce(Buffer.from('<html>a web page</html>'));
    const { photosFailed } = await add([
      { label: 'A', photo_url: 'https://x.pl/a' },
      { label: 'B', photo_url: 'https://x.pl/b' },
      { label: 'C', photo_url: 'https://x.pl/c' },
    ]);
    expect(shopping.addItem).toHaveBeenCalledTimes(3);
    expect(photos.set).toHaveBeenCalledTimes(1);
    expect(photosFailed).toEqual(expect.arrayContaining([{ label: 'A', reason: 'url_blocked' }, { label: 'B', reason: 'photo_format' }]));
  });

  it('downloads at most PHOTOS_PER_ADD_MAX photos, and none for an item a retry finds in place', async () => {
    const { photosFailed } = await add(Array.from({ length: PHOTOS_PER_ADD_MAX + 1 }, (_, i) => ({ label: `I${i}`, photo_url: 'https://x.pl/a' })));
    expect(fetchMock).toHaveBeenCalledTimes(PHOTOS_PER_ADD_MAX);
    expect(photosFailed).toEqual([{ label: `I${PHOTOS_PER_ADD_MAX}`, reason: 'photo_limit' }]);

    fetchMock.mockClear();
    shopping.addItem.mockResolvedValueOnce({ id: 'i1', shoppingListId: 'l1', photoKey: 'k' });
    await add([{ label: 'Lamp', photo_url: 'https://x.pl/a' }]);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('updatePublicShoppingItem', () => {
  const update = (c: any) => updatePublicShoppingItem(shopping, photos, 'a1', 'i1', c);

  it('a bad photo address changes nothing', async () => {
    fetchMock.mockRejectedValueOnce(new PublicFetchError('url_status'));
    await expect(update({ label: 'New', photo_url: 'https://x.pl/a' })).rejects.toMatchObject({
      code: 'validation_failed', details: { fields: { photo_url: ['url_status'] } },
    });
    expect(shopping.updateItem).not.toHaveBeenCalled();
  });

  it('sets, keeps and removes the photo', async () => {
    expect((await update({ photo_url: 'https://x.pl/a' })).has_photo).toBe(true);
    expect(photos.set).toHaveBeenCalledTimes(1);
    expect(await update({ checked: true })).toMatchObject({ link: 'https://s.pl/1', has_photo: true });
    expect(photos.remove).not.toHaveBeenCalled();
    expect((await update({ photo_url: null })).has_photo).toBe(false);
    expect(photos.remove).toHaveBeenCalledWith('a1', 'i1');
  });
});
