import type { SyncChange } from '@budget/shared-types';

/** Payload references a write cannot do without: Prisma reads an undefined id as "no filter". */
const REQUIRED_REFS: Partial<Record<SyncChange['entityType'], string[]>> = {
  expense_tag: ['expenseId', 'tagId'],
  income_tag: ['incomeId', 'tagId'],
  project_expense: ['projectId', 'expenseId'],
  project_income: ['projectId', 'incomeId'],
  expense_category_split: ['expenseId', 'categoryId'],
  investment_transaction: ['holdingId'],
  shopping_list_item: ['shoppingListId'],
  tripExpenseShare: ['expenseId', 'userId'],
};

/** Entity types whose delete also goes by the payload references, not by `entityId`. */
const REFS_ON_DELETE = new Set(['tripExpenseShare']);
/** Entity types whose update goes by `entityId` alone. */
const REFS_ONLY_ON_CREATE = new Set(['investment_transaction', 'shopping_list_item']);

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** An object under an id key would reach Prisma as a filter operator (`{ not: '' }`). */
function hasObjectId(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(hasObjectId);
  if (!isObject(value)) return false;
  return Object.entries(value).some(
    ([key, v]) => (/(^id|Id)$/.test(key) && typeof v === 'object' && v !== null) || hasObjectId(v),
  );
}

/**
 * The change made safe to dispatch, or the reason it cannot be. The push itself is never rejected for one
 * bad change: old app versions replay queued bodies, and a refused push would block the whole queue.
 */
export function readSyncChange(raw: unknown): { change: SyncChange } | { entityId: string; error: string } {
  const entityId = isObject(raw) && typeof raw.entityId === 'string' ? raw.entityId : '';
  if (!isObject(raw)) return { entityId, error: 'Invalid change' };
  if (!entityId) return { entityId, error: 'Invalid entityId' };
  if (typeof raw.entityType !== 'string') return { entityId, error: 'Invalid entityType' };

  // A delete may come without a payload.
  const payload = isObject(raw.payload) ? raw.payload : {};
  if (hasObjectId(payload)) return { entityId, error: 'Invalid id in payload' };

  const type = raw.entityType;
  const needsRefs =
    raw.operation === 'delete'
      ? REFS_ON_DELETE.has(type)
      : raw.operation === 'create' || !REFS_ONLY_ON_CREATE.has(type);
  const refs = needsRefs && Object.prototype.hasOwnProperty.call(REQUIRED_REFS, type) ? REQUIRED_REFS[type as SyncChange['entityType']]! : [];
  const missing = refs.find((key) => typeof payload[key] !== 'string' || !payload[key]);
  if (missing) return { entityId, error: `Missing ${missing}` };

  return { change: { ...raw, payload } as unknown as SyncChange };
}
