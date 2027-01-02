import { create } from 'zustand';
import { randomUUID } from 'expo-crypto';
import type { Tag } from '@budget/shared-types';
import * as tagRepo from '@/db/tagRepository';
import { Platform } from 'react-native';
import { endListLoad, startListLoad } from '@/features/loading/listLoads';
import { useAccountStore } from './accountStore';
import { api } from '@/services/api';
import { maybeDecrypt } from '@/services/encryptionHelper';
import { getPendingEntityIds } from '@/db/entityQueueRepository';
import { drainEntityQueue, queueEntityChange, queueUnsentRows, trackEntityChanges } from './entityQueue';

interface TagState {
  tags: Tag[];
  isLoading: boolean;

  loadTags: () => Promise<void>;
  createTag: (name: string, color?: string, icon?: string) => Promise<Tag>;
  updateTag: (id: string, updates: { name?: string; color?: string; icon?: string }) => Promise<void>;
  deleteTag: (id: string) => Promise<void>;
  searchTags: (query: string) => Tag[];
  getMostUsedTags: (limit?: number) => Tag[];
  addTagToExpense: (tagId: string, expenseId: string) => Promise<void>;
  removeTagFromExpense: (tagId: string, expenseId: string) => Promise<void>;
  getTagsForExpense: (expenseId: string) => Promise<Tag[]>;
  syncFromServer: (serverTags: any[], changedSinceRequest?: Set<string>) => Promise<void>;
  reset: () => void;
}

export const useTagStore = create<TagState>((set, get) => ({
  tags: [],
  isLoading: false,

  loadTags: async () => {
    const accountId = useAccountStore.getState().currentAccountId;
    if (!accountId) return;
    startListLoad('tags', accountId);
    set({ isLoading: true });
    try {
      const tags = await tagRepo.getAllTags(accountId);
      set({ tags });
      // On web the local read is always empty, so only the server's answer counts.
      if (Platform.OS !== 'web') endListLoad('tags', accountId, true);
      // Fire-and-forget: send what is queued, then fetch from server
      void (async () => {
        await drainEntityQueue(accountId);
        if (useAccountStore.getState().currentAccountId !== accountId) return;
        const changed = trackEntityChanges();
        try {
          const serverTags = await api.getTags();
          if (!serverTags) throw new Error('no answer');
          await get().syncFromServer(serverTags, changed.ids);
          endListLoad('tags', accountId, true);
        } finally {
          changed.stop();
        }
        await queueUnsentRows('tag', accountId, await tagRepo.getAllTags(accountId));
      })().catch((e) => {
        console.warn('[tagStore] tag sync deferred (offline?):', e?.message ?? e);
        endListLoad('tags', accountId, false);
      });
    } finally {
      set({ isLoading: false });
    }
  },

  createTag: async (name: string, color?: string, icon?: string) => {
    const accountId = useAccountStore.getState().currentAccountId;
    if (!accountId) throw new Error('No account');
    const now = new Date();
    const id = randomUUID();
    const tag: Tag = {
      id,
      accountId,
      name,
      color: color || undefined,
      icon: icon || undefined,
      usageCount: 0,
      createdAt: now,
      updatedAt: now,
      isDeleted: false,
      syncStatus: 'pending',
      syncVersion: 0,
    };
    await tagRepo.insertTag(tag);
    set({ tags: [...get().tags, tag] });
    // The local id goes as clientId so the server can resolve it back to its PK.
    await queueEntityChange({ entityType: 'tag', entityId: id, operation: 'create', accountId, row: tag });
    return tag;
  },

  updateTag: async (id: string, updates: { name?: string; color?: string; icon?: string }) => {
    const tag = get().tags.find(t => t.id === id);
    if (!tag) return;
    const updated = { ...tag, ...updates, updatedAt: new Date() };
    await tagRepo.upsertTag(updated);
    set({ tags: get().tags.map(t => t.id === id ? updated : t) });
    await queueEntityChange({
      entityType: 'tag',
      entityId: id,
      operation: 'update',
      accountId: updated.accountId,
      row: updated,
      updates,
    });
  },

  deleteTag: async (id: string) => {
    const accountId =
      get().tags.find(t => t.id === id)?.accountId ?? useAccountStore.getState().currentAccountId;
    await tagRepo.deleteTag(id);
    set({ tags: get().tags.filter(t => t.id !== id) });
    if (accountId) await queueEntityChange({ entityType: 'tag', entityId: id, operation: 'delete', accountId });
  },

  searchTags: (query: string) => {
    const q = query.toLowerCase();
    return get().tags.filter(t => t.name.toLowerCase().includes(q));
  },

  getMostUsedTags: (limit = 10) => {
    return [...get().tags].sort((a, b) => b.usageCount - a.usageCount).slice(0, limit);
  },

  addTagToExpense: async (tagId: string, expenseId: string) => {
    const now = new Date();
    const id = randomUUID();
    await tagRepo.insertExpenseTag({
      id,
      expenseId,
      tagId,
      createdAt: now,
      updatedAt: now,
      isDeleted: false,
      syncVersion: 0,
    });
  },

  removeTagFromExpense: async (tagId: string, expenseId: string) => {
    await tagRepo.removeExpenseTag(expenseId, tagId);
  },

  getTagsForExpense: async (expenseId: string) => {
    return await tagRepo.getTagsForExpense(expenseId);
  },

  syncFromServer: async (serverTags: any[], changedSinceRequest = new Set<string>()) => {
    // Collect built rows so web (no real SQLite) can fall back to them when the
    // post-upsert read-back is empty.
    const built: Tag[] = [];
    // A row with a change still queued is newer than the server's copy of it.
    const pending = await getPendingEntityIds('tag');
    for (const tag of serverTags) {
      const ids = [tag.id, tag.clientId];
      if (ids.some((i) => pending.has(i) || changedSinceRequest.has(i))) continue;
      // Decrypt encrypted fields if present
      const known = get().tags.find((t) => t.id === (tag.clientId ?? tag.id));
      const decrypted = await maybeDecrypt('tag', tag, tag.accountId, known);

      const entity: Tag = {
        // Converge to the server's clientId when it has one, so a tag created on
        // this device keeps its local id; otherwise adopt the server PK.
        id: tag.clientId ?? tag.id,
        accountId: tag.accountId,
        name: decrypted.name,
        color: tag.color || undefined,
        icon: tag.icon || undefined,
        usageCount: tag.usageCount || 0,
        createdAt: new Date(tag.createdAt),
        updatedAt: new Date(tag.updatedAt),
        isDeleted: tag.isDeleted ?? false,
        syncStatus: 'synced',
        syncVersion: tag.syncVersion || 0,
      };
      await tagRepo.upsertTag(entity);
      if (!entity.isDeleted) built.push(entity);
    }
    // Reload from local DB only (don't call loadTags to avoid infinite loop)
    const accountId = useAccountStore.getState().currentAccountId;
    if (!accountId) return;
    // Drop orphaned local 'pending' tags whose name now exists as a synced
    // server tag — legacy duplicates from before clientId reconciliation.
    const all = await tagRepo.getAllTags(accountId);
    const syncedIdByName = new Map<string, string>();
    for (const t of all) {
      if (t.syncStatus === 'synced') syncedIdByName.set(t.name, t.id);
    }
    for (const t of all) {
      if (
        t.syncStatus === 'pending' &&
        !pending.has(t.id) &&
        syncedIdByName.has(t.name) &&
        syncedIdByName.get(t.name) !== t.id
      ) {
        await tagRepo.deleteTag(t.id);
      }
    }
    const tags = await tagRepo.getAllTags(accountId);
    // Web (no real SQLite): read-back is empty — fall back to built server rows.
    // A row changed here while the list was on its way is newer than the list: keep it.
    const own = get().tags.filter(
      (x) => (pending.has(x.id) || changedSinceRequest.has(x.id)) && !built.some((b) => b.id === x.id),
    );
    set({ tags: tags.length > 0 ? tags : [...built, ...own] });
  },

  // Torn down on every account switch by `accountStore`'s
  // `clearAccountScopedCaches()` — see the comment there for why it lives at
  // the account boundary rather than in each screen that reads this store.
  reset: () => set({ tags: [], isLoading: false }),
}));
