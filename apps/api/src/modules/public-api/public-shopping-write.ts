import { NotFoundException } from '@nestjs/common';
import { createHash, randomUUID } from 'crypto';
import type { PrismaService } from '../../database/prisma.service';
import type { ShoppingListService } from '../shopping-list/shopping-list.service';
import { PublicApiError } from './public-api-error';
import { readShoppingList, type PublicShoppingList } from './public-read-extended.views';

/**
 * Shopping-list writes shared by `POST/PATCH/DELETE /public/v1/shopping-list…` and the MCP write tools
 * (ABA-990), so both surfaces add, change and remove items exactly alike, through `ShoppingListService`.
 * Callers have already authorized `shopping:write` and refused a tier-1 account.
 */

type Shopping = Pick<ShoppingListService, 'resolveOrCreateDefaultForAdd' | 'addItem' | 'updateItem' | 'deleteItem'>;

/** A stable UUID-shaped clientId for item `index` of a keyed add, so a retry with the same key adds nothing twice. */
export function itemClientId(key: string, index: number): string {
  const h = createHash('sha256').update(`mcp-shopping:${key.toLowerCase()}:${index}`).digest('hex');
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
}

/**
 * Adds `items` to the list `listId` (id or client id of this account's list), otherwise to the account's
 * first active list, created if there is none. With an idempotency key every item gets a derived clientId,
 * so a retry of the same call adds nothing twice. Returns the list written to, as `readShoppingList` shows it.
 */
export async function addPublicShoppingItems(
  shopping: Shopping,
  prisma: PrismaService,
  ctx: { accountId: string; userId: string },
  listId: string | undefined,
  idempotencyKey: string | undefined,
  items: readonly ShoppingItemToAdd[],
): Promise<PublicShoppingList> {
  const target = listId ?? (await shopping.resolveOrCreateDefaultForAdd(ctx.accountId, ctx.userId)).id;
  let writtenTo = target;
  await notFoundAs('Shopping list', async () => {
    for (const [index, item] of items.entries()) {
      const row = await shopping.addItem(ctx.accountId, ctx.userId, target, {
        clientId: idempotencyKey ? itemClientId(idempotencyKey, index) : randomUUID(),
        rawLabel: item.label,
        quantity: item.quantity,
        unitPrice: item.unit_price,
        note: item.note,
      });
      // The resolved server id: `target` may have been the list's client id.
      writtenTo = row.shoppingListId;
    }
  });
  return readShoppingList(prisma, ctx.accountId, writtenTo);
}

export interface ShoppingItemChange {
  checked?: boolean;
  label?: string;
  quantity?: number;
  unit_price?: number | null;
  note?: string | null;
}

/** The changed item on `/public/v1`: amounts as decimal strings, as every public read writes them. */
export interface PublicShoppingItemUpdated {
  id: string;
  label: string;
  quantity: string;
  unit_price: string | null;
  note: string | null;
  checked: boolean;
}

/** True when the change names no field at all (the caller answers `400 validation_failed`). */
export function isEmptyShoppingChange(c: ShoppingItemChange): boolean {
  return [c.checked, c.label, c.quantity, c.unit_price, c.note].every((v) => v === undefined);
}

/** Changes one item of this account; another account's or a deleted item is `404 not_found`. */
export async function updatePublicShoppingItem(
  shopping: Shopping,
  accountId: string,
  itemId: string,
  c: ShoppingItemChange,
): Promise<PublicShoppingItemUpdated> {
  const item = await notFoundAs('Shopping list item', () =>
    shopping.updateItem(accountId, itemId, {
      isChecked: c.checked,
      rawLabel: c.label,
      quantity: c.quantity,
      unitPrice: c.unit_price,
      note: c.note,
    }),
  );
  return {
    id: item.id,
    label: item.rawLabel,
    quantity: Number(item.quantity).toFixed(3),
    unit_price: item.unitPrice == null ? null : Number(item.unitPrice).toFixed(2),
    note: item.note ?? null,
    checked: item.isChecked,
  };
}

/** Removes (soft-deletes) one item of this account; another account's or a missing item is `404 not_found`. */
export async function removePublicShoppingItem(shopping: Shopping, accountId: string, itemId: string): Promise<void> {
  await notFoundAs('Shopping list item', () => shopping.deleteItem(accountId, itemId));
}
