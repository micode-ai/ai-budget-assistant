import { AsyncLocalStorage } from 'node:async_hooks';

/**
 * Who is looking, for private expenses (ABA private expense).
 *
 * - `viewerId` decides what is SHOWN: a private expense's details appear only to its author.
 * - `actorId` decides what may be WRITTEN: only the author changes a private expense.
 *
 * No store (bots, crons, gateways) means "nobody is looking": everything private is redacted.
 * That is the safe default, so a new read path is private without doing anything.
 */
export interface PrivacyStore {
  viewerId?: string;
  actorId?: string;
}

export const privacyStorage = new AsyncLocalStorage<PrivacyStore>();

export const currentViewerId = () => privacyStorage.getStore()?.viewerId;
export const currentActorId = () => privacyStorage.getStore()?.actorId;

/**
 * Runs `fn` as if nobody were looking. Use for anything whose result outlives the request or is
 * shared between members: account-keyed caches, stored alerts, AI prompts. The write guard stays.
 */
export function runRedacted<T>(fn: () => Promise<T>): Promise<T> {
  // `await` inside the store: a PrismaPromise is lazy and would otherwise execute outside it.
  return privacyStorage.run({ actorId: currentActorId() }, async () => await fn());
}

/** For a `where`: rows the current actor may take away with them (exports, backups). */
export function visibleExpenseWhere() {
  const actor = currentActorId();
  return { AND: [{ OR: actor ? [{ isPrivate: false }, { userId: actor }] : [{ isPrivate: false }] }] };
}
