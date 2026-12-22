import { Prisma } from '@prisma/client';
import { currentActorId, currentViewerId, privacyStorage } from './privacy-context';

/**
 * The one server-side redaction point for private expenses. Every Prisma query passes through it,
 * so a list, search, chat tool, export or public API route cannot forget to redact.
 *
 * What stays visible to others: id, amount, currency, date, category and who added it — totals and
 * budgets need them. Everything that says WHAT it was is removed here.
 *
 * Not covered (no Prisma model to hook): `$queryRaw`. Do not select expense text in raw SQL.
 */
export const PRIVATE_EXPENSE_LABEL = 'Private expense';

/** Columns nulled on a private expense the viewer did not write. */
const NULLED_FIELDS = [
  'merchant', 'notes', 'time', 'locationLat', 'locationLng', 'locationName',
  'receiptUrl', 'receiptImage', 'receiptMimeType', 'receiptFingerprint', 'externalRef',
  'paymentMethod', 'paymentCard', 'worthIt', 'discountAmount', 'depositAmount', 'tipAmount',
  'debtContactName', 'encryptedPayload', 'userSubscriptionId',
] as const;

/** Relations emptied on a private expense. Category splits stay: they carry the totals. */
const EMPTIED_RELATIONS = ['items', 'expenseTags', 'documents', 'receiptParts'] as const;

/**
 * A query that filters, sorts or groups by one of these would confirm a hidden value by matching it
 * ("search: ring"), so it sees only visible rows.
 */
const PROBE_KEYS = new Set<string>([
  'description', ...NULLED_FIELDS, ...EMPTIED_RELATIONS,
]);

/**
 * For bulk WRITES a sealed-payload filter reveals nothing (private is not offered on encrypted
 * accounts), and narrowing by it left other members' private rows behind in a category merge.
 */
const WRITE_PROBE_KEYS = new Set([...PROBE_KEYS].filter((k) => k !== 'encryptedPayload'));

/** `runExternalRefLookup`: a duplicate check may match on the ref. */
const REF_LOOKUP_PROBE_KEYS = new Set([...PROBE_KEYS].filter((k) => k !== 'externalRef'));

/** A write of only these (see `touchExpenses`) changes nothing the author owns. */
const TOUCH_KEYS = new Set(['syncVersion', 'updatedAt']);

/** Child models whose rows ARE the details; filtered through their `expense` relation. */
const DETAIL_MODELS = new Set(['ExpenseItem', 'ExpenseTag', 'ExpenseDocument', 'ExpenseReceiptPart']);

const READ_ACTIONS = new Set([
  'findMany', 'findFirst', 'findFirstOrThrow', 'findUnique', 'findUniqueOrThrow',
  'count', 'aggregate', 'groupBy',
]);
const GUARDED_WRITES = new Set(['update', 'delete', 'upsert']);
const BULK_WRITES = new Set(['updateMany', 'deleteMany']);
/** Child rows another member may not edit or remove. Splits are readable but still the author's. */
const GUARDED_CHILDREN = new Set([...DETAIL_MODELS, 'ExpenseCategorySplit']);
/** A category merge or child removal re-points every row, private ones included. */
const REMAP_KEYS = new Set(['categoryId', 'childId', 'syncVersion', 'updatedAt']);

type Obj = Record<string, any>;

const relations = new Map<string, Map<string, string>>(
  Prisma.dmmf.datamodel.models.map((m) => [
    m.name,
    new Map(m.fields.filter((f) => f.kind === 'object').map((f) => [f.name, f.type])),
  ]),
);

const isObj = (v: unknown): v is Obj =>
  !!v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date) && !Buffer.isBuffer(v);

function visibleFilter(viewerId: string | undefined): Obj {
  return viewerId ? { OR: [{ isPrivate: false }, { userId: viewerId }] } : { isPrivate: false };
}

function mentionsProbeKey(node: unknown, keys: Set<string>): boolean {
  if (Array.isArray(node)) return node.some((n) => mentionsProbeKey(n, keys));
  if (!isObj(node)) return false;
  // A relation filter on another model (`project: { description }`) is not about the expense, but
  // over-filtering there only hides private rows from a search, which is the safe direction.
  return Object.entries(node).some(
    ([k, v]) => v !== undefined && (keys.has(k) || mentionsProbeKey(v, keys)),
  );
}

function withFilter(where: unknown, filter: Obj): Obj {
  const base = isObj(where) ? where : {};
  const and = base.AND === undefined ? [] : Array.isArray(base.AND) ? base.AND : [base.AND];
  return { ...base, AND: [...and, filter] };
}

/**
 * A `select` that reaches an Expense must also read `isPrivate` and `userId`, or there is nothing to
 * decide on. Returns a copy of the args plus the "undo" list of keys the caller did not ask for.
 */
interface Plan {
  added: string[];
  children: Record<string, Plan>;
}

function planSelection(model: string, args: Obj): { args: Obj; plan: Plan } {
  const plan: Plan = { added: [], children: {} };
  let next = args;
  if (model === 'Expense' && args.select) {
    const select = { ...args.select };
    for (const key of ['isPrivate', 'userId']) {
      if (!select[key]) {
        select[key] = true;
        plan.added.push(key);
      }
    }
    next = { ...args, select };
  }
  for (const part of ['select', 'include'] as const) {
    const block = next[part];
    if (!block) continue;
    let copy: Obj | undefined;
    for (const [field, value] of Object.entries(block)) {
      const type = relations.get(model)?.get(field);
      if (!type || !value) continue;
      const child = planSelection(type, isObj(value) ? value : {});
      plan.children[field] = child.plan;
      if (isObj(value) && child.args !== value) (copy ??= { ...block })[field] = child.args;
    }
    if (copy) next = { ...next, [part]: copy };
  }
  return { args: next, plan };
}

function redactRow(row: Obj, keepRef: boolean): void {
  for (const key of NULLED_FIELDS) {
    if (key in row && !(keepRef && key === 'externalRef')) row[key] = null;
  }
  if ('description' in row) row.description = PRIVATE_EXPENSE_LABEL;
  for (const key of EMPTIED_RELATIONS) if (Array.isArray(row[key])) row[key] = [];
  if (Array.isArray(row.categorySplits)) {
    row.categorySplits = row.categorySplits.map((s: Obj) => ({
      ...s,
      ...('notes' in s && { notes: null }),
      ...('encryptedPayload' in s && { encryptedPayload: null }),
    }));
  }
  if (Array.isArray(row.projectExpenses)) row.projectExpenses = [];
}

function redactResult(
  model: string,
  result: unknown,
  plan: Plan,
  viewerId: string | undefined,
  keepRef: boolean,
): void {
  if (Array.isArray(result)) {
    for (const row of result) redactResult(model, row, plan, viewerId, keepRef);
    return;
  }
  if (!isObj(result)) return;
  for (const [field, child] of Object.entries(plan.children)) {
    redactResult(relations.get(model)!.get(field)!, result[field], child, viewerId, keepRef);
  }
  if (model === 'Expense') {
    if (result.isPrivate === true && result.userId !== viewerId) redactRow(result, keepRef);
    for (const key of plan.added) delete result[key];
  }
}

export function privateExpenseMiddleware(): Prisma.Middleware {
  return async (params, next) => {
    const model = params.model as string | undefined;
    if (!model) return next(params);

    const viewerId = currentViewerId();
    const actorId = currentActorId();
    const refLookup = privacyStorage.getStore()?.refLookup === true;
    const readKeys = refLookup ? REF_LOOKUP_PROBE_KEYS : PROBE_KEYS;
    const reading = READ_ACTIONS.has(params.action);
    let args: Obj = params.args ?? {};

    if (model === 'Expense' && GUARDED_WRITES.has(params.action) && actorId) {
      // Part of the statement itself, so there is no extra read and no race: somebody else's
      // private row is simply not found (P2025), and an upsert onto it fails on the unique key.
      args = { ...args, where: withFilter(args.where, visibleFilter(actorId)) };
    }

    if (model === 'Expense' && BULK_WRITES.has(params.action) && actorId) {
      // Bulk delete, or a filter that names a hidden value (a merchant rule applied to history).
      if (
        params.action === 'deleteMany' ||
        args.data?.isDeleted !== undefined ||
        (!Object.keys(args.data ?? {}).every((k) => TOUCH_KEYS.has(k)) &&
          mentionsProbeKey(args.where, WRITE_PROBE_KEYS))
      ) {
        args = { ...args, where: withFilter(args.where, visibleFilter(actorId)) };
      }
    }

    if (
      GUARDED_CHILDREN.has(model) &&
      actorId &&
      (GUARDED_WRITES.has(params.action) || BULK_WRITES.has(params.action)) &&
      params.action !== 'upsert' &&
      !(params.action === 'updateMany' && Object.keys(args.data ?? {}).every((k) => REMAP_KEYS.has(k)))
    ) {
      args = { ...args, where: withFilter(args.where, { expense: { is: visibleFilter(actorId) } }) };
    }

    if (reading) {
      if (model === 'Expense') {
        const grouped = ([] as string[]).concat(args.by ?? [], args.distinct ?? []);
        if (
          mentionsProbeKey(args.where, readKeys) ||
          mentionsProbeKey(args.orderBy, readKeys) ||
          grouped.some((k) => readKeys.has(k))
        ) {
          args = { ...args, where: withFilter(args.where, visibleFilter(viewerId)) };
        }
      } else if (DETAIL_MODELS.has(model)) {
        args = { ...args, where: withFilter(args.where, { expense: { is: visibleFilter(viewerId) } }) };
      }
    }

    // count/aggregate/groupBy take a `select` of their own shape and return no rows to redact.
    if (params.action === 'count' || params.action === 'aggregate' || params.action === 'groupBy') {
      return next({ ...params, args });
    }

    const planned = planSelection(model, args);
    const result = await next(params.args === undefined ? params : { ...params, args: planned.args });
    redactResult(model, result, planned.plan, viewerId, refLookup);
    return result;
  };
}
