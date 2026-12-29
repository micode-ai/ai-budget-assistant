/**
 * A tag or project renamed or deleted while offline stays queued, is not undone
 * by a pull, and reaches the server when it is back.
 */
import { useAccountStore } from '../accountStore';
import { useProjectStore } from '../projectStore';
import { useTagStore } from '../tagStore';
import { drainEntityQueue, trackEntityChanges } from '../entityQueue';
const queueMock = jest.requireMock('../../db/entityQueueRepository') as typeof import('../../db/__mocks__/entityQueueRepository');
import * as projectRepo from '../../db/projectRepository';
import * as tagRepo from '../../db/tagRepository';

jest.mock('../../db/entityQueueRepository');
jest.mock('../../db/tagRepository');
jest.mock('../../db/projectRepository');
jest.mock('expo-crypto', () => ({ randomUUID: () => require('crypto').randomUUID() }));

let mockUnlocked = false;
let mockTier = 0;
jest.mock('../encryptionStore', () => ({
  useEncryptionStore: {
    getState: () => ({
      isUnlocked: mockUnlocked,
      getAccountKey: () => (mockUnlocked ? { key: new Uint8Array(32), keyVersion: 1 } : null),
      getAccountTier: async () => mockTier,
    }),
  },
}));

let mockOffline = false;
let mockError: unknown;
const mockCalls: unknown[][] = [];
jest.mock('../../services/api', () => {
  const methods: Record<string, unknown> = {};
  return {
    api: new Proxy(methods, {
      get: (target, method: string) =>
        (target[method] ??= async (...args: unknown[]) => {
          if (mockOffline) throw new TypeError('Network request failed');
          if (method === 'getAccountEncryptionStatus') return { encryptionTier: mockTier };
          if (method === 'getAccountEncryptionKey') return {};
          if (mockError) throw mockError;
          mockCalls?.push([method, ...args]);
          return {};
        }),
    }),
  };
});

const ACC = 'acc-1';
const PINNED = { accountId: ACC };
const row = { id: 'row-1', accountId: ACC, name: 'Old', syncStatus: 'synced', createdAt: new Date(), updatedAt: new Date() };
const serverRow = { ...row, clientId: 'row-1', createdAt: '2026-01-01', updatedAt: '2026-01-01' };

beforeEach(() => {
  jest.clearAllMocks();
  queueMock.resetQueue();
  mockCalls.length = 0;
  mockOffline = true;
  mockError = undefined;
  mockUnlocked = false;
  mockTier = 0;
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.mocked(tagRepo.getAllTags).mockResolvedValue([]);
  jest.mocked(projectRepo.getAllProjects).mockResolvedValue([]);
  useAccountStore.setState({ currentAccountId: ACC } as never);
  useTagStore.setState({ tags: [row] } as never);
  useProjectStore.setState({ projects: [row] } as never);
});

async function reconnect() {
  await drainEntityQueue(ACC);
  mockOffline = false;
  await drainEntityQueue(ACC);
}

test.each([
  ['tag', () => useTagStore.getState().updateTag('row-1', { name: 'New' }), 'updateTag'],
  ['project', () => useProjectStore.getState().updateProject('row-1', { name: 'New' }), 'updateProject'],
])('an offline %s rename is sent on reconnect', async (_type, rename, method) => {
  await rename();
  await drainEntityQueue(ACC);
  expect(queueMock.queue).toHaveLength(1);

  await reconnect();
  expect(mockCalls).toEqual([[method, 'row-1', { name: 'New' }, PINNED]]);
  expect(queueMock.queue).toHaveLength(0);
});

test.each([
  ['tag', () => useTagStore.getState().deleteTag('row-1'), 'deleteTag'],
  ['project', () => useProjectStore.getState().deleteProject('row-1'), 'deleteProject'],
])('an offline %s delete is sent on reconnect', async (_type, remove, method) => {
  await remove();
  await reconnect();
  expect(mockCalls).toEqual([[method, 'row-1', PINNED]]);
  expect(queueMock.queue).toHaveLength(0);
});

test('a pull does not overwrite a row with a queued change', async () => {
  await useTagStore.getState().updateTag('row-1', { name: 'New' });
  await useTagStore.getState().syncFromServer([serverRow]);
  expect(tagRepo.upsertTag).toHaveBeenCalledTimes(1);

  await useProjectStore.getState().deleteProject('row-1');
  await useProjectStore.getState().syncFromServer([serverRow]);
  expect(useProjectStore.getState().projects).toEqual([]);
});

test('a delete of a row the server does not have is done', async () => {
  await useTagStore.getState().deleteTag('row-1');
  mockOffline = false;
  mockError = Object.assign(new Error('Tag not found'), { status: 404 });
  await drainEntityQueue(ACC);
  expect(queueMock.queue).toHaveLength(0);
});

test('a rejected change is dropped after ten attempts', async () => {
  await useTagStore.getState().updateTag('row-1', { name: 'New' });
  await drainEntityQueue(ACC);
  mockOffline = false;
  mockError = Object.assign(new Error('nope'), { status: 400 });
  for (let i = 0; i < 11; i++) await drainEntityQueue(ACC);
  expect(queueMock.queue).toHaveLength(0);
});

test.each([true, false])('on an encrypted account a name waits for the key (unlocked at edit: %s)', async (unlocked) => {
  mockUnlocked = unlocked;
  mockTier = 1;
  await useTagStore.getState().updateTag('row-1', { name: 'SECRET' });
  await drainEntityQueue(ACC);
  mockUnlocked = false;
  await reconnect();
  expect(mockCalls).toEqual([]);
  expect(queueMock.queue).toHaveLength(1);
});

test('a list requested before a delete does not bring the row back', async () => {
  mockOffline = false;
  const changed = trackEntityChanges();
  await useTagStore.getState().deleteTag('row-1');
  await drainEntityQueue(ACC);
  expect(queueMock.queue).toHaveLength(0);
  await useTagStore.getState().syncFromServer([serverRow], changed.ids);
  changed.stop();
  expect(tagRepo.upsertTag).not.toHaveBeenCalled();
});

test('on web a pull keeps rows changed while its request was in flight', async () => {
  // Web reads nothing back from SQLite, so the list is what the pull builds.
  const other = { ...serverRow, id: 'row-2', clientId: 'row-2' };
  await useTagStore.getState().syncFromServer([serverRow, other], new Set(['row-1']));
  expect(useTagStore.getState().tags.map((t) => t.id).sort()).toEqual(['row-1', 'row-2']);
  await useProjectStore.getState().syncFromServer([serverRow, other], new Set(['row-1']));
  expect(useProjectStore.getState().projects.map((p) => p.id).sort()).toEqual(['row-1', 'row-2']);
});
