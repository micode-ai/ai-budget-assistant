/**
 * The tags of an existing expense: writing an edit, resending a removal, taking the server's set.
 *
 * A create-upsert (the retry of an unsent row) only ever ADDS tags on the server, so a tag taken off
 * while offline is remembered separately and sent as its own update.
 */
import { Platform } from 'react-native';
import { generateUUID } from '@budget/shared-utils';
import type { Expense } from '@budget/shared-types';
import {
  deleteExpenseTags,
  forgetRemovedTags,
  getRemovedTagIds,
  getTagsForExpense,
  insertExpenseTag,
  removeExpenseTag,
} from '@/db/tagRepository';
import { api } from '@/services/api';

interface ServerTagLink {
  id: string;
  tagId?: string;
  tag?: { id: string; clientId?: string | null } | null;
  isDeleted?: boolean;
}

/** Web has no SQLite: what was taken off there and is not sent yet. */
const removedOnWeb = new Map<string, Set<string>>();

/** A tag made on a device keeps that device's id locally, so links go by `clientId` first. */
const localTagId = (link: ServerTagLink) => link.tag?.clientId ?? link.tagId ?? link.tag?.id;

/** The server's tags of an expense as local ids; `undefined` when the response does not carry them. */
export function serverTagIds(links: unknown): string[] | undefined {
  if (!Array.isArray(links)) return undefined;
  return (links as ServerTagLink[])
    .filter((l) => !l.isDeleted)
    .map(localTagId)
    .filter((id): id is string => !!id);
}

/** Store the tags an edit chose. `before` is what the row held in memory (web has nothing else). */
export async function saveExpenseTags(expenseId: string, tagIds: string[], before: string[] = []): Promise<void> {
  if (Platform.OS === 'web') {
    const removed = removedOnWeb.get(expenseId) ?? new Set<string>();
    before.forEach((id) => removed.add(id));
    tagIds.forEach((id) => removed.delete(id));
    removedOnWeb.set(expenseId, removed);
    return;
  }
  const stored = (await getTagsForExpense(expenseId)).map((t) => t.id);
  for (const id of stored) if (!tagIds.includes(id)) await removeExpenseTag(expenseId, id);
  const now = new Date();
  for (const tagId of tagIds) {
    if (stored.includes(tagId)) continue;
    await insertExpenseTag({ id: generateUUID(), expenseId, tagId, createdAt: now, updatedAt: now });
  }
}

export async function settleRemovedTags(expenseId: string): Promise<void> {
  removedOnWeb.delete(expenseId);
  if (Platform.OS !== 'web') await forgetRemovedTags(expenseId);
}

/** After a retry: the server's answer still lists a tag taken off here, so send the set without it. */
export async function resendRemovedTags(expense: Expense, answer: unknown): Promise<void> {
  const removed =
    Platform.OS === 'web' ? removedOnWeb.get(expense.id) ?? new Set<string>() : new Set(await getRemovedTagIds(expense.id));
  if (removed.size === 0) return;
  const held = serverTagIds((answer as { expenseTags?: unknown } | null)?.expenseTags) ?? [];
  if (held.some((id) => removed.has(id))) {
    await api.updateExpense(expense.id, { tagIds: held.filter((id) => !removed.has(id)) });
  }
  await settleRemovedTags(expense.id);
}

/** Make the stored links match the server's. Only for a row with nothing unsent. */
export async function adoptServerTags(
  expenseId: string,
  links: unknown,
  stored: Set<string> | undefined,
): Promise<void> {
  const ids = serverTagIds(links);
  if (!ids) return;
  const same = ids.length === (stored?.size ?? 0) && ids.every((id) => stored?.has(id));
  if (same) return;
  await deleteExpenseTags(expenseId);
  const now = new Date();
  for (const tagId of new Set(ids)) {
    await insertExpenseTag({ id: generateUUID(), expenseId, tagId, createdAt: now, updatedAt: now });
  }
}
