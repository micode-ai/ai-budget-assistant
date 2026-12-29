import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { ShoppingItemPhotoResponse } from '@budget/shared-types';
import { PrismaService } from '../../database/prisma.service';
import type { ItemPhoto } from './shopping-list-photo.util';

/** One photo per shopping list item. Any member may change it, like the rest of the item. */
@Injectable()
export class ShoppingListPhotoService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveItem(accountId: string, idOrClientId: string) {
    const item = await this.prisma.shoppingListItem.findFirst({
      where: { accountId, isDeleted: false, OR: [{ id: idOrClientId }, { clientId: idOrClientId }] },
      select: { id: true, photoKey: true, account: { select: { encryptionTier: true } } },
    });
    if (!item) throw new NotFoundException('Item not found');
    return item;
  }

  async set(accountId: string, itemId: string, photoKey: string, photo: ItemPhoto): Promise<{ photoKey: string }> {
    const item = await this.resolveItem(accountId, itemId);
    // Files are not end-to-end encrypted, so an encrypted account keeps none (as expense documents).
    if (item.account.encryptionTier > 0) throw new ConflictException('photo_encrypted');
    await this.prisma.$transaction([
      this.prisma.shoppingListItemPhoto.upsert({
        where: { itemId: item.id },
        create: { itemId: item.id, ...photo },
        update: photo,
      }),
      this.prisma.shoppingListItem.update({
        where: { id: item.id },
        data: { photoKey, syncVersion: { increment: 1 } },
      }),
    ]);
    return { photoKey };
  }

  async get(accountId: string, itemId: string): Promise<ShoppingItemPhotoResponse> {
    const item = await this.resolveItem(accountId, itemId);
    const photo = item.photoKey
      ? await this.prisma.shoppingListItemPhoto.findUnique({ where: { itemId: item.id }, select: { data: true, mimeType: true } })
      : null;
    if (!photo) throw new NotFoundException('Photo not found');
    return { photoKey: item.photoKey!, mimeType: photo.mimeType, imageBase64: Buffer.from(photo.data).toString('base64') };
  }

  async remove(accountId: string, itemId: string): Promise<void> {
    const item = await this.resolveItem(accountId, itemId);
    await this.prisma.$transaction([
      this.prisma.shoppingListItemPhoto.deleteMany({ where: { itemId: item.id } }),
      this.prisma.shoppingListItem.update({
        where: { id: item.id },
        data: { photoKey: null, syncVersion: { increment: 1 } },
      }),
    ]);
  }
}
