import { BadRequestException, NotFoundException } from '@nestjs/common';
import { createHash, randomUUID } from 'crypto';
import type { PrismaService } from '../../database/prisma.service';
import { fetchPublicFile, PublicFetchError } from '../../common/utils/fetch-public-file';
import { ITEM_PHOTO_MAX_BYTES, toItemPhoto, type ItemPhoto } from '../shopping-list/shopping-list-photo.util';
import type { ShoppingListPhotoService } from '../shopping-list/shopping-list-photo.service';
import type { ShoppingListService } from '../shopping-list/shopping-list.service';
import { PublicApiError } from './public-api-error';
import { readShoppingList, type PublicShoppingList } from './public-read-extended.views';

/**
 * Shopping-list writes shared by `POST/PATCH/DELETE /public/v1/shopping-list…` and the MCP write tools
 * (ABA-990), so both surfaces add, change and remove items exactly alike, through `ShoppingListService`.
 * Callers have already authorized `shopping:write` and refused a tier-1 account.
 */

type Shopping = Pick<ShoppingListService, 'resolveOrCreateDefaultForAdd' | 'createList' | 'addItem' | 'updateItem' | 'deleteItem'>;
type Photos = Pick<ShoppingListPhotoService, 'set' | 'remove'>;

/** Photos one add call may download; the rest of the items are added without one and reported. */
export const PHOTOS_PER_ADD_MAX = 10;

/** Downloads a photo for an item. Throws a code: `url_*`, `file_too_large` or `photo_format`. */
async function downloadPhoto(url: string): Promise<ItemPhoto> {
  return toItemPhoto(await fetchPublicFile(url, ITEM_PHOTO_MAX_BYTES));
}

function photoErrorCode(err: unknown): string | null {
  if (err instanceof PublicFetchError) return err.code;
  return err instanceof BadRequestException ? err.message : null;
}

/** A stable UUID-shaped clientId for item `index` of a keyed add, so a retry with the same key adds nothing twice. */
export function itemClientId(key: string, index: number): string {
  return derivedClientId(`mcp-shopping:${key.toLowerCase()}:${index}`);
}

function derivedClientId(seed: string): string {
  const h = createHash('sha256').update(seed).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** A service's NotFoundException (another account's id, a deleted row) becomes the public 404. */
export async function notFoundAs<T>(noun: string, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (err) {
    if (err instanceof NotFoundException) throw new PublicApiError(404, 'not_found', `${noun} not found.`);
    throw err;
  }
}

export interface ShoppingItemToAdd {
  label: string;
  quantity?: number;
  unit_price?: number;
  note?: string;
  link?: string;
  /** https address of an image; the server downloads it and keeps a copy. */
  photo_url?: string;
}

export interface FailedPhoto {
  label: string;
  /** `url_invalid`, `url_blocked`, `url_unreachable`, `url_status`, `file_too_large`, `photo_format` or `photo_limit`. */
  reason: string;
}

/** Creates an empty list. With an idempotency key a retry answers the list the first call made. */
export async function createPublicShoppingList(
  shopping: Shopping,
  prisma: PrismaService,
  ctx: { accountId: string; userId: string },
  name: string,
  idempotencyKey: string | undefined,
): Promise<PublicShoppingList> {
  const list = await shopping.createList(ctx.accountId, ctx.userId, {
    clientId: idempotencyKey ? derivedClientId(`public-shopping-list:${idempotencyKey.toLowerCase()}`) : randomUUID(),
    name,
  });
  return readShoppingList(prisma, ctx.accountId, list.id);
}

/**
 * Adds `items` to the list `listId` (id or client id of this account's list), otherwise to the account's
 * first active list, created if there is none. With an idempotency key every item gets a derived clientId,
 * so a retry of the same call adds nothing twice. Returns the list written to, as `readShoppingList` shows it.
 * A photo that cannot be downloaded never costs the item: it is added without one and named in `photosFailed`.
 */
export async function addPublicShoppingItems(
  shopping: Shopping,
  photos: Photos,
  prisma: PrismaService,
  ctx: { accountId: string; userId: string },
  listId: string | undefined,
  idempotencyKey: string | undefined,
  items: readonly ShoppingItemToAdd[],
): Promise<{ list: PublicShoppingList; photosFailed: FailedPhoto[] }> {
  const target = listId ?? (await shopping.resolveOrCreateDefaultForAdd(ctx.accountId, ctx.userId)).id;
  let writtenTo = target;
  const withPhoto: Array<{ id: string; label: string; url: string }> = [];
  await notFoundAs('Shopping list', async () => {
    for (const [index, item] of items.entries()) {
      const row = await shopping.addItem(ctx.accountId, ctx.userId, target, {
        clientId: idempotencyKey ? itemClientId(idempotencyKey, index) : randomUUID(),
        rawLabel: item.label,
        quantity: item.quantity,
        unitPrice: item.unit_price,
        note: item.note,
        linkUrl: item.link,
      });
      // The resolved server id: `target` may have been the list's client id.
      writtenTo = row.shoppingListId;
      // A retried call finds the photo of the first one in place.
      if (item.photo_url && !row.photoKey) withPhoto.push({ id: row.id, label: item.label, url: item.photo_url });
    }
  });
  const photosFailed: FailedPhoto[] = withPhoto.slice(PHOTOS_PER_ADD_MAX).map((p) => ({ label: p.label, reason: 'photo_limit' }));
  await Promise.all(
    withPhoto.slice(0, PHOTOS_PER_ADD_MAX).map(async (p) => {
      try {
        await photos.set(ctx.accountId, p.id, randomUUID(), await downloadPhoto(p.url));
      } catch (err) {
        photosFailed.push({ label: p.label, reason: photoErrorCode(err) ?? 'photo_failed' });
      }
    }),
  );
  return { list: await readShoppingList(prisma, ctx.accountId, writtenTo), photosFailed };
}

export interface ShoppingItemChange {
  checked?: boolean;
  label?: string;
  quantity?: number;
  unit_price?: number | null;
  note?: string | null;
  link?: string | null;
  /** https address of an image to copy; null removes the photo. */
  photo_url?: string | null;
}

/** The changed item on `/public/v1`: amounts as decimal strings, as every public read writes them. */
export interface PublicShoppingItemUpdated {
  id: string;
  label: string;
  quantity: string;
  unit_price: string | null;
  note: string | null;
  link: string | null;
  has_photo: boolean;
  checked: boolean;
}

/** True when the change names no field at all (the caller answers `400 validation_failed`). */
export function isEmptyShoppingChange(c: ShoppingItemChange): boolean {
  return [c.checked, c.label, c.quantity, c.unit_price, c.note, c.link, c.photo_url].every((v) => v === undefined);
}

/** Changes one item of this account; another account's or a deleted item is `404 not_found`. */
export async function updatePublicShoppingItem(
  shopping: Shopping,
  photos: Photos,
  accountId: string,
  itemId: string,
  c: ShoppingItemChange,
): Promise<PublicShoppingItemUpdated> {
  let photo: ItemPhoto | null = null;
  if (c.photo_url) {
    try {
      // Before the item changes, so a bad address changes nothing.
      photo = await downloadPhoto(c.photo_url);
    } catch (err) {
      const code = photoErrorCode(err);
      if (!code) throw err;
      throw new PublicApiError(400, 'validation_failed', 'The photo could not be used.', { fields: { photo_url: [code] } });
    }
  }
  const item = await notFoundAs('Shopping list item', () =>
    shopping.updateItem(accountId, itemId, {
      isChecked: c.checked,
      rawLabel: c.label,
      quantity: c.quantity,
      unitPrice: c.unit_price,
      note: c.note,
      linkUrl: c.link,
    }),
  );
  let hasPhoto = item.photoKey != null;
  if (photo) {
    const bytes = photo;
    await notFoundAs('Shopping list item', () => photos.set(accountId, itemId, randomUUID(), bytes));
    hasPhoto = true;
  } else if (c.photo_url === null) {
    await notFoundAs('Shopping list item', () => photos.remove(accountId, itemId));
    hasPhoto = false;
  }
  return {
    id: item.id,
    label: item.rawLabel,
    quantity: Number(item.quantity).toFixed(3),
    unit_price: item.unitPrice == null ? null : Number(item.unitPrice).toFixed(2),
    note: item.note ?? null,
    link: item.linkUrl ?? null,
    has_photo: hasPhoto,
    checked: item.isChecked,
  };
}

/** Removes (soft-deletes) one item of this account; another account's or a missing item is `404 not_found`. */
export async function removePublicShoppingItem(shopping: Shopping, accountId: string, itemId: string): Promise<void> {
  await notFoundAs('Shopping list item', () => shopping.deleteItem(accountId, itemId));
}
