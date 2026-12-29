import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { ShoppingListPhotoService } from './shopping-list-photo.service';
import { ITEM_PHOTO_MAX_BYTES, toItemPhoto } from './shopping-list-photo.util';

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(20)]);

function build(item: any = { id: 'i1', photoKey: 'k1', account: { encryptionTier: 0 } }) {
  const prisma: any = {
    shoppingListItem: { findFirst: jest.fn().mockResolvedValue(item), update: jest.fn() },
    shoppingListItemPhoto: { upsert: jest.fn(), deleteMany: jest.fn(), findUnique: jest.fn().mockResolvedValue({ data: JPEG, mimeType: 'image/jpeg' }) },
    $transaction: jest.fn(async (ops: unknown[]) => ops),
  };
  return { prisma, service: new ShoppingListPhotoService(prisma) };
}

describe('ShoppingListPhotoService', () => {
  it('stores the photo and its key on an item of the caller account', async () => {
    const { prisma, service } = build();
    await expect(service.set('a1', 'client-1', 'k2', toItemPhoto(JPEG))).resolves.toEqual({ photoKey: 'k2' });
    expect(prisma.shoppingListItem.findFirst.mock.calls[0][0].where).toEqual({
      accountId: 'a1', isDeleted: false, OR: [{ id: 'client-1' }, { clientId: 'client-1' }],
    });
    // The resolved server id, never the raw param.
    expect(prisma.shoppingListItemPhoto.upsert.mock.calls[0][0]).toEqual({
      where: { itemId: 'i1' }, create: { itemId: 'i1', data: JPEG, mimeType: 'image/jpeg' }, update: { data: JPEG, mimeType: 'image/jpeg' },
    });
    expect(prisma.shoppingListItem.update.mock.calls[0][0].data).toEqual({ photoKey: 'k2', syncVersion: { increment: 1 } });
  });

  it('refuses an encrypted account and an item of another account', async () => {
    const encrypted = build({ id: 'i1', photoKey: null, account: { encryptionTier: 1 } });
    await expect(encrypted.service.set('a1', 'i1', 'k', toItemPhoto(JPEG))).rejects.toThrow(ConflictException);
    expect(encrypted.prisma.shoppingListItemPhoto.upsert).not.toHaveBeenCalled();

    const missing = build(null);
    await expect(missing.service.get('a2', 'i1')).rejects.toThrow(NotFoundException);
    await expect(missing.service.remove('a2', 'i1')).rejects.toThrow(NotFoundException);
  });

  it('gives the photo back, and 404 when the item has none', async () => {
    await expect(build().service.get('a1', 'i1')).resolves.toEqual({ photoKey: 'k1', mimeType: 'image/jpeg', imageBase64: JPEG.toString('base64') });
    await expect(build({ id: 'i1', photoKey: null, account: { encryptionTier: 0 } }).service.get('a1', 'i1')).rejects.toThrow(NotFoundException);
  });
});

it('toItemPhoto refuses other formats and oversized files', () => {
  expect(() => toItemPhoto(Buffer.from('<html>not an image</html>'))).toThrow(new BadRequestException('photo_format'));
  expect(() => toItemPhoto(Buffer.concat([JPEG, Buffer.alloc(ITEM_PHOTO_MAX_BYTES)]))).toThrow(new BadRequestException('photo_size'));
});
