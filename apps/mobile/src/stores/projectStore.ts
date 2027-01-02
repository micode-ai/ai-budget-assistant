import { create } from 'zustand';
import { randomUUID } from 'expo-crypto';
import type { Project, Currency } from '@budget/shared-types';
import * as projectRepo from '@/db/projectRepository';
import { Platform } from 'react-native';
import { endListLoad, startListLoad } from '@/features/loading/listLoads';
import { useAccountStore } from './accountStore';
import { api } from '@/services/api';
import { maybeDecrypt } from '@/services/encryptionHelper';
import { getPendingEntityIds } from '@/db/entityQueueRepository';
import { drainEntityQueue, queueEntityChange, queueUnsentRows, trackEntityChanges } from './entityQueue';

interface ProjectState {
  projects: Project[];
  isLoading: boolean;

  loadProjects: () => Promise<void>;
  createProject: (data: {
    name: string;
    description?: string;
    color?: string;
    icon?: string;
    startDate?: Date;
    endDate?: Date;
    budget?: number;
    currencyCode?: Currency;
  }) => Promise<Project>;
  updateProject: (id: string, updates: {
    name?: string;
    description?: string;
    color?: string;
    icon?: string;
    startDate?: Date;
    endDate?: Date;
    budget?: number;
    currencyCode?: Currency;
    isArchived?: boolean;
  }) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  getActiveProjects: () => Project[];
  getArchivedProjects: () => Project[];
  syncFromServer: (serverProjects: any[], changedSinceRequest?: Set<string>) => Promise<void>;
  reset: () => void;
}

export const useProjectStore = create<ProjectState>((set, get) => ({
  projects: [],
  isLoading: false,

  loadProjects: async () => {
    const accountId = useAccountStore.getState().currentAccountId;
    if (!accountId) return;
    startListLoad('projects', accountId);
    set({ isLoading: true });
    try {
      const projects = await projectRepo.getAllProjects(accountId);
      set({ projects });
      // On web the local read is always empty, so only the server's answer counts.
      if (Platform.OS !== 'web') endListLoad('projects', accountId, true);
      // Fire-and-forget: send what is queued, then fetch from server
      void (async () => {
        await drainEntityQueue(accountId);
        if (useAccountStore.getState().currentAccountId !== accountId) return;
        const changed = trackEntityChanges();
        try {
          const serverProjects = await api.getProjects(true);
          if (!serverProjects) throw new Error('no answer');
          await get().syncFromServer(serverProjects, changed.ids);
          endListLoad('projects', accountId, true);
        } finally {
          changed.stop();
        }
        await queueUnsentRows('project', accountId, await projectRepo.getAllProjects(accountId));
      })().catch((e) => {
        console.warn('[projectStore] project sync deferred (offline?):', e?.message ?? e);
        endListLoad('projects', accountId, false);
      });
    } finally {
      set({ isLoading: false });
    }
  },

  createProject: async (data) => {
    const accountId = useAccountStore.getState().currentAccountId;
    if (!accountId) throw new Error('No account');
    const now = new Date();
    const id = randomUUID();
    const localId = randomUUID();
    const project: Project = {
      id,
      accountId,
      localId,
      name: data.name,
      description: data.description,
      color: data.color,
      icon: data.icon,
      startDate: data.startDate,
      endDate: data.endDate,
      budget: data.budget,
      currencyCode: data.currencyCode,
      isArchived: false,
      createdAt: now,
      updatedAt: now,
      isDeleted: false,
      syncStatus: 'pending',
      syncVersion: 0,
    };
    await projectRepo.insertProject(project);
    set({ projects: [...get().projects, project] });
    // The local id goes as `localId` so the server stores it as clientId.
    await queueEntityChange({ entityType: 'project', entityId: id, operation: 'create', accountId, row: project });
    return project;
  },

  updateProject: async (id, updates) => {
    const project = get().projects.find(p => p.id === id);
    if (!project) return;
    const updated = { ...project, ...updates, updatedAt: new Date() };
    await projectRepo.upsertProject(updated);
    set({ projects: get().projects.map(p => p.id === id ? updated : p) });
    await queueEntityChange({
      entityType: 'project',
      entityId: id,
      operation: 'update',
      accountId: updated.accountId,
      row: updated,
      updates,
    });
  },

  deleteProject: async (id: string) => {
    const accountId =
      get().projects.find(p => p.id === id)?.accountId ?? useAccountStore.getState().currentAccountId;
    await projectRepo.deleteProject(id);
    set({ projects: get().projects.filter(p => p.id !== id) });
    if (accountId) await queueEntityChange({ entityType: 'project', entityId: id, operation: 'delete', accountId });
  },

  getActiveProjects: () => {
    return get().projects.filter(p => !p.isArchived && !p.isDeleted);
  },

  getArchivedProjects: () => {
    return get().projects.filter(p => p.isArchived && !p.isDeleted);
  },

  syncFromServer: async (serverProjects: any[], changedSinceRequest = new Set<string>()) => {
    // Collect built rows so web (no real SQLite) can fall back to them when the
    // post-upsert read-back is empty.
    const built: Project[] = [];
    // A row with a change still queued is newer than the server's copy of it.
    const pending = await getPendingEntityIds('project');
    for (const proj of serverProjects) {
      const ids = [proj.id, proj.clientId];
      if (ids.some((i) => pending.has(i) || changedSinceRequest.has(i))) continue;
      // The server's clientId is the local project's id.
      // If they differ, a duplicate local row exists — clean it up.
      const localId = proj.clientId || proj.localId;
      if (localId && localId !== proj.id) {
        const oldLocal = await projectRepo.getProjectById(localId);
        if (oldLocal) {
          await projectRepo.reassignProjectExpenses(localId, proj.id);
          await projectRepo.hardDeleteProject(localId);
        }
      }

      // Decrypt encrypted fields if present
      const known = get().projects.find((p) => p.id === proj.id || p.id === localId);
      const decrypted = await maybeDecrypt('project', proj, proj.accountId, known);

      const entity: Project = {
        id: proj.id,
        accountId: proj.accountId,
        localId: localId || proj.id,
        name: decrypted.name,
        description: decrypted.description || undefined,
        color: proj.color || undefined,
        icon: proj.icon || undefined,
        startDate: proj.startDate ? new Date(proj.startDate) : undefined,
        endDate: proj.endDate ? new Date(proj.endDate) : undefined,
        budget: decrypted.budget || undefined,
        currencyCode: proj.currencyCode || undefined,
        isArchived: proj.isArchived ?? false,
        createdAt: new Date(proj.createdAt),
        updatedAt: new Date(proj.updatedAt),
        isDeleted: proj.isDeleted ?? false,
        syncStatus: 'synced',
        syncVersion: proj.syncVersion || 0,
      };
      await projectRepo.upsertProject(entity);
      if (!entity.isDeleted) built.push(entity);
    }
    // Reload from local DB only (don't call loadProjects to avoid infinite loop)
    const accountId = useAccountStore.getState().currentAccountId;
    if (!accountId) return;
    const projects = await projectRepo.getAllProjects(accountId);
    // Web (no real SQLite): read-back is empty — fall back to built server rows.
    // A row changed here while the list was on its way is newer than the list: keep it.
    const own = get().projects.filter(
      (x) => (pending.has(x.id) || changedSinceRequest.has(x.id)) && !built.some((b) => b.id === x.id),
    );
    set({ projects: projects.length > 0 ? projects : [...built, ...own] });
  },

  // Torn down on every account switch by `accountStore`'s
  // `clearAccountScopedCaches()` — see the comment there for why it lives at
  // the account boundary rather than in each screen that reads this store.
  reset: () => set({ projects: [], isLoading: false }),
}));
