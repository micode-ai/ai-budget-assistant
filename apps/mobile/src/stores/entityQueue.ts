/**
 * Offline queue for tag and project writes. A change is stored in `sync_queue`
 * and replayed through the REST routes, which resolve a device id (`clientId`)
 * and keep ciphertext in step. Web has no local database, so it sends at once.
 */
import { Platform } from 'react-native';
import { ENCRYPTION_FIELDS } from '@budget/shared-utils';
import * as queueRepo from '@/db/entityQueueRepository';
import type {
  NewQueuedEntityChange,
  QueuedEntityChange,
  QueuedEntityType,
} from '@/db/entityQueueRepository';
import { ENTITY_QUEUE_MAX_ATTEMPTS } from '@/db/entityQueue.constants';
import { isDemoAccountId } from '@/features/demo/demoAccount';
import { api } from '@/services/api';
import { EncryptionLockedError, getAccountEncryptionTier, keyForWrite, maybeEncrypt } from '@/services/encryptionHelper';
import { encryptedName, sendUpdate } from '@/services/encryptedWrite';

type EntityChange = Omit<NewQueuedEntityChange, 'payload'> & {
  row?: object;
  updates?: object;
};

/** The server cannot be reached or cannot serve anyone right now: keep everything, try later. */
const STOP_STATUSES = [401, 408, 429, 502, 503, 504];

/** The server's row, nothing, or `held`: not sent because the account key is not loaded. */
type Sent = { id?: string; clientId?: string | null } | 'held' | undefined;

const errorMessage = (e: unknown) => (e instanceof Error ? e.message : String(e));

function isUnreachable(e: unknown): boolean {
  const { status, code } = (e ?? {}) as { status?: unknown; code?: unknown };
  if (typeof status !== 'number') return true;
  if (code === 'ACCOUNT_DELETED' || code === 'ACCOUNT_ARCHIVED') return true;
  return STOP_STATUSES.includes(status);
}

const watchers = new Set<Set<string>>();

/**
 * Ids changed on this device from now until `stop()`. A server list requested
 * before a change is older than it, even once the change has been sent.
 */
export function trackEntityChanges(): { ids: Set<string>; stop: () => void } {
  const ids = new Set<string>();
  watchers.add(ids);
  return { ids, stop: () => watchers.delete(ids) };
}

/** Record a local tag or project change and send it, now or when the server is reachable. */
export async function queueEntityChange({ row, updates, ...change }: EntityChange): Promise<void> {
  for (const ids of watchers) ids.add(change.entityId);
  if (!change.accountId || isDemoAccountId(change.accountId)) return;
  const entry: NewQueuedEntityChange = {
    ...change,
    payload: {
      row: row as Record<string, any> | undefined,
      keys: updates && Object.keys(updates),
    },
  };
  const warn = (e: unknown) =>
    console.warn(`[entityQueue] ${change.entityType} ${change.operation} not sent:`, errorMessage(e));
  if (Platform.OS === 'web') {
    void send({ ...entry, id: '', attempts: 0 }).catch(warn);
    return;
  }
  try {
    await queueRepo.enqueueEntityChange(entry);
  } catch (e) {
    warn(e);
    return;
  }
  void drainEntityQueue(change.accountId);
}

const inflight = new Map<string, Promise<void>>();
const rerun = new Set<string>();

/**
 * Replay the account's queued changes. Single-flight per account: a call made
 * while a drain runs schedules one more pass after it. Never rejects.
 */
export function drainEntityQueue(accountId: string): Promise<void> {
  if (Platform.OS === 'web') return Promise.resolve();
  const running = inflight.get(accountId);
  if (running) {
    rerun.add(accountId);
    return running;
  }
  const run = (async () => {
    try {
      do {
        rerun.delete(accountId);
        await doDrain(accountId);
      } while (rerun.has(accountId));
    } catch (e) {
      console.warn('[entityQueue] drain failed:', errorMessage(e));
    } finally {
      inflight.delete(accountId);
    }
  })();
  inflight.set(accountId, run);
  return run;
}

async function doDrain(accountId: string): Promise<void> {
  const entries = await queueRepo.getQueuedEntityChanges(accountId);
  // Rows whose earlier change did not go through: a later one must not overtake it.
  const blocked = new Set<string>();

  for (const entry of entries) {
    const key = `${entry.entityType}:${entry.entityId}`;
    if (blocked.has(key)) continue;
    if (entry.attempts >= ENTITY_QUEUE_MAX_ATTEMPTS) {
      console.warn(`[entityQueue] dropping a ${entry.entityType} ${entry.operation} the server keeps rejecting`);
      await queueRepo.deleteQueuedEntityChange(entry.id);
      continue;
    }

    let response: Sent = undefined;
    try {
      response = await send(entry);
    } catch (e) {
      // A row the server does not have is a row already deleted.
      if (entry.operation !== 'delete' || (e as { status?: unknown }).status !== 404) {
        console.warn(`[entityQueue] ${entry.entityType} ${entry.operation} not sent:`, errorMessage(e));
        if (isUnreachable(e)) return;
        await queueRepo.recordEntityQueueFailure(entry.id, errorMessage(e));
        blocked.add(key);
        continue;
      }
    }
    if (response === 'held') {
      blocked.add(key);
      continue;
    }

    await queueRepo.deleteQueuedEntityChange(entry.id);
    if (entry.operation !== 'create') continue;
    await queueRepo.markEntitySynced(entry.entityType, entry.entityId);
    // The server adopted a row of the same name under another device's id.
    if (response?.id && response.clientId && response.clientId !== entry.entityId) {
      await queueRepo.retargetEntityChanges(entry.entityType, entry.entityId, response.id);
      const from = entry.entityId;
      for (const later of entries) {
        if (later.entityType === entry.entityType && later.entityId === from) later.entityId = response.id;
      }
    }
  }
}

const isoDate = (value: unknown) => (value ? new Date(value as string | Date).toISOString() : undefined);

async function send(entry: QueuedEntityChange): Promise<Sent> {
  const { entityType, entityId, operation, accountId, payload } = entry;
  const options = { accountId };
  // Web keeps nothing to send later, so only a queued change can fail and wait for the key.
  const seal = { background: Platform.OS !== 'web', patient: Platform.OS === 'web' };

  if (operation === 'delete') {
    if (entityType === 'tag') await api.deleteTag(entityId, options);
    else await api.deleteProject(entityId, options);
    return undefined;
  }

  const row = payload.row as Record<string, any> & { id: string };
  if (Platform.OS !== 'web' && (await mustHold(entityType, payload.keys, accountId))) return 'held';

  if (operation === 'update') {
    const updates = Object.fromEntries((payload.keys ?? []).map((k) => [k, row[k]]));
    return sendUpdate(entityType, updates, row, accountId, (body) =>
      entityType === 'tag'
        ? api.updateTag(entityId, body, options)
        : api.updateProject(entityId, body, options),
      seal,
    );
  }

  if (entityType === 'tag') {
    const { payload: enc, encryptedPayload, encryptionKeyVersion } = await maybeEncrypt(
      'tag',
      { name: row.name },
      accountId,
      seal,
    );
    return api.createTag(
      {
        name: enc.name ?? encryptedName(row.id),
        color: row.color,
        icon: row.icon,
        clientId: row.id,
        encryptedPayload,
        encryptionKeyVersion,
      } as any,
      options,
    );
  }

  const { payload: enc, encryptedPayload, encryptionKeyVersion } = await maybeEncrypt(
    'project',
    { name: row.name, description: row.description, budget: row.budget },
    accountId,
    seal,
  );
  return api.createProject(
    {
      localId: row.id,
      name: enc.name ?? encryptedName(row.id),
      description: enc.description,
      color: row.color,
      icon: row.icon,
      startDate: isoDate(row.startDate),
      endDate: isoDate(row.endDate),
      budget: enc.budget,
      currencyCode: row.currencyCode,
      encryptedPayload,
      encryptionKeyVersion,
    },
    options,
  );
}

/**
 * Whether sending now would put an encrypted field on the wire readable, however
 * the change was made. Throws when the account's tier cannot be read, so an
 * unknown tier never sends.
 */
async function mustHold(
  entityType: QueuedEntityType,
  keys: string[] | undefined,
  accountId: string,
): Promise<boolean> {
  const config = ENCRYPTION_FIELDS[entityType];
  const fields = [...config.tier1, ...config.tier2];
  if (keys && !keys.some((k) => fields.includes(k))) return false;
  try {
    // A queued change can be old: encryption may have been turned on elsewhere since the last answer.
    await getAccountEncryptionTier(accountId, { fresh: true });
    await keyForWrite(accountId, { background: true });
    return false;
  } catch (e) {
    if (e instanceof EncryptionLockedError) return true;
    throw e;
  }
}

/**
 * Queue a create for rows still `pending` with nothing queued: they were made
 * before the queue existed. Call after a pull, which marks the rows the server
 * already has as synced.
 */
export async function queueUnsentRows(
  entityType: QueuedEntityType,
  accountId: string,
  rows: { id: string; syncStatus: string }[],
): Promise<void> {
  const unsent = rows.filter((r) => r.syncStatus === 'pending');
  if (unsent.length === 0) return;
  const queued = await queueRepo.getPendingEntityIds(entityType);
  for (const row of unsent) {
    if (queued.has(row.id)) continue;
    await queueEntityChange({ entityType, entityId: row.id, operation: 'create', accountId, row });
  }
}
