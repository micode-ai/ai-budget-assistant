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
  /** See `runExternalRefLookup`. */
  refLookup?: boolean;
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

/** Runs `fn` as `viewerId` would see it, e.g. to compute what a push to that member says. */
export function runAsViewer<T>(viewerId: string, fn: () => Promise<T>): Promise<T> {
  return privacyStorage.run({ viewerId, actorId: currentActorId() }, async () => await fn());
}

/**
 * Lets a duplicate check find an `externalRef` held by another member's private expense. The key is
 * unique per account, so a hidden holder would otherwise surface as a failed insert that rolls back
 * the whole import. Only the ref itself is exposed; every other detail stays redacted.
 */
export function runExternalRefLookup<T>(fn: () => Promise<T>): Promise<T> {
  return privacyStorage.run({ ...privacyStorage.getStore(), refLookup: true }, async () => await fn());
}

/**
 * Runs `fn` without the author-only write guard. Only for giving back rows the SERVER itself hid
 * (a converted entry whose transfer is removed): the guard would skip another member's private
 * expense and leave it deleted for good. Never pass ids taken from a request.
 */
export function runWithoutActor<T>(fn: () => Promise<T>): Promise<T> {
  return privacyStorage.run({ viewerId: currentViewerId() }, async () => await fn());
}

/** For a `where` on an expense RELATION, which the middleware does not narrow. */
export function viewerExpenseWhere() {
  const viewer = currentViewerId();
  return viewer ? { OR: [{ isPrivate: false }, { userId: viewer }] } : { isPrivate: false };
}

/** For a `where`: rows the current actor may take away with them (exports, backups). */
export function visibleExpenseWhere() {
  const actor = currentActorId();
  return { AND: [{ OR: actor ? [{ isPrivate: false }, { userId: actor }] : [{ isPrivate: false }] }] };
}
