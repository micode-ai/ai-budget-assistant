import type { Category, CoicopDivision, Tag } from '@budget/shared-types';
import { httpClient } from './http-client';

export const categoriesApi = {
  getCategories() {
    return httpClient.request<Category[]>('/categories');
  },

  createCategory(data: {
    name: string;
    icon?: string;
    color?: string;
    type: string;
    parentId?: string;
    /** Device-generated id — makes a resent create idempotent server-side. */
    clientId?: string;
    encryptedPayload?: string;
    encryptionKeyVersion?: number;
  }) {
    return httpClient.request<Category>('/categories', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateCategory(
    id: string,
    data: {
      name?: string;
      icon?: string;
      color?: string;
      coicopDivision?: CoicopDivision | null;
      /** Needs-vs-wants label; `null` resets to the default. Online only. */
      spendingNature?: 'essential' | 'flexible' | null;
      /** A server id or a clientId; `null` clears the parent. */
      parentId?: string | null;
    },
  ) {
    return httpClient.request<Category>(`/categories/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  deleteCategory(id: string) {
    return httpClient.request<void>(`/categories/${id}`, { method: 'DELETE' });
  },

  /** Online only, never queued. `id` is the server id (a clientId also resolves). */
  setCategoryArchived(id: string, archived: boolean) {
    return httpClient.request<{ categories: Array<Record<string, unknown>> }>(
      `/categories/${id}/${archived ? 'archive' : 'restore'}`,
      { method: 'POST' },
    );
  },

  /**
   * Move everything behind `id` to `targetId` and soft-delete `id` (ABA-915).
   * Online only: one server transaction, never queued — a destructive bulk
   * move must not run later on stale data. Pass server ids (see
   * `resolveServerCategory`); the server also accepts a clientId.
   */
  mergeCategory(id: string, targetId: string) {
    return httpClient.request<{
      merged: true;
      sourceId: string;
      targetId: string;
      moved: { expenses: number; incomes: number; splits: number; budgetCategories: number; children: number };
    }>(`/categories/${id}/merge`, {
      method: 'POST',
      body: JSON.stringify({ targetId }),
    });
  },

  getTags() {
    return httpClient.request<Tag[]>('/tags');
  },

  createTag(data: { name: string; color?: string; icon?: string; clientId?: string }, options?: { accountId?: string }) {
    return httpClient.request<Tag>('/tags', {
      method: 'POST',
      body: JSON.stringify(data),
      ...(options?.accountId ? { headers: { 'X-Account-Id': options.accountId } } : {}),
    });
  },

  updateTag(id: string, data: { name?: string; color?: string; icon?: string }, options?: { accountId?: string }) {
    return httpClient.request<Tag>(`/tags/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
      ...(options?.accountId ? { headers: { 'X-Account-Id': options.accountId } } : {}),
    });
  },

  deleteTag(id: string, options?: { accountId?: string }) {
    return httpClient.request<void>(`/tags/${id}`, {
      method: 'DELETE',
      ...(options?.accountId ? { headers: { 'X-Account-Id': options.accountId } } : {}),
    });
  },
};
