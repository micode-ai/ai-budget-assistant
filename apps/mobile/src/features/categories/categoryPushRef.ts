import { canEncryptFor } from '../../services/encryptionHelper';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface CategoryPushRef {
  categoryId?: string;
  categoryName?: string;
}

type PushableCategory = {
  name?: string | null;
  accountId?: string | null;
  systemKey?: string | null;
  nameCustomized?: boolean;
};

/** Whether the category's name may not leave this device readable. A catalog name is public. */
export function isPrivateName(category: PushableCategory | null | undefined): boolean {
  if (!category?.accountId || (category.systemKey && !category.nameCustomized)) return false;
  return canEncryptFor(category.accountId);
}

/**
 * How a transaction's category is addressed when it is pushed to the server.
 *
 * The id goes first, the name only beside it as a fallback. The id is either
 * the server's PK (adopted on pull) or this device's own id, which the server
 * also knows as the category's `clientId` — both resolve, and an id cannot be
 * confused with another category the way a name can: an account can hold one
 * name twice, and a name-only push once filed incomes under a deleted expense
 * category of the same name (ABA-666). The name still travels so a category
 * that has not reached the server yet resolves anyway.
 *
 * A seeded `default-*` id is not a UUID and means nothing to the server, so
 * that row keeps being sent by name, exactly as before.
 *
 * On an account this device encrypts for, a user-chosen name is not sent at all
 * (it is an encrypted field); the id alone addresses the row.
 */
export function categoryPushRef(
  categoryId: string | null | undefined,
  category: PushableCategory | null | undefined,
): CategoryPushRef {
  if (!categoryId) return {};
  if (isPrivateName(category)) return { categoryId };
  const name = category?.name || undefined;
  if (!name) return { categoryId };
  if (!UUID_RE.test(categoryId)) return { categoryId: name };
  return { categoryId, categoryName: name };
}
