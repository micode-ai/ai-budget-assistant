import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../../database/prisma.service';
import { decodeCursor, encodeCursor, invalidCursor } from './cursor.util';
import { isDateOnly, PUBLIC_EXPENSES_DEFAULT_LIMIT, type ListPublicExpensesQueryDto } from './dto/public-expense.dto';
import type { PublicExpenseRow } from './mappers/public-expense.mapper';
import { PublicApiError } from './public-api-error';

/**
 * The public API's expense READS go straight to Prisma (writes still go through `ExpensesService`):
 * `ExpensesService.findAll` is offset-paginated, has no merchant/project filter, and selects
 * internal columns. Every query here is account-scoped and excludes `isPlanned` (not spend, never
 * visible publicly).
 *
 * Never selects `receiptImage` — that column holds a whole photo/PDF. `has_receipt` comes from
 * `attachReceiptFlags`, a second query on `receiptImage IS NOT NULL`, which Postgres answers from
 * the tuple's null bitmap without fetching the TOASTed bytes. That is the same predicate the app
 * itself uses to decide "has a receipt" (`getReceiptImage`, the guest split page); `receiptMimeType`
 * is NOT a reliable proxy — it can be null on a row that has bytes (e.g. carried by a cross-account
 * merge from an older row), and a stale mime on a row whose bytes were cleared would claim a
 * receipt the receipt endpoint then 404s.
 */

/** Columns + pre-filtered relations the mapper reads; shared by list, detail and (Task 9) the changes feed. */
export const PUBLIC_EXPENSE_SELECT = {
  id: true,
  userId: true,
  amount: true,
  currencyCode: true,
  date: true,
  time: true,
  categoryId: true,
  description: true,
  merchant: true,
  notes: true,
  locationLat: true,
  locationLng: true,
  locationName: true,
  discountAmount: true,
  depositAmount: true,
  isDebt: true,
  isDebtRepayment: true,
  isSplitReceivable: true,
  isRecurring: true,
  source: true,
  createdAt: true,
  updatedAt: true,
  user: { select: { name: true } },
  createdByOAuthClient: { select: { clientId: true, name: true } },
  expenseTags: {
    where: { isDeleted: false, tag: { isDeleted: false } },
    orderBy: { createdAt: 'asc' },
    select: { tag: { select: { id: true, name: true } } },
  },
  projectExpenses: {
    where: { isDeleted: false, project: { isDeleted: false } },
    orderBy: { createdAt: 'asc' },
    take: 1,
    select: { project: { select: { id: true, name: true } } },
  },
  categorySplits: {
    where: { isDeleted: false },
    orderBy: { createdAt: 'asc' },
    select: { categoryId: true, amount: true },
  },
} satisfies Prisma.ExpenseSelect;

/** `PUBLIC_EXPENSE_SELECT` plus the live line items — detail and the changes feed. */
export const PUBLIC_EXPENSE_DETAIL_SELECT = {
  ...PUBLIC_EXPENSE_SELECT,
  items: {
    where: { isDeleted: false },
    orderBy: { sortOrder: 'asc' },
    select: {
      id: true,
      description: true,
      quantity: true,
      unitPrice: true,
      totalPrice: true,
      lineDiscount: true,
      categoryId: true,
    },
  },
} satisfies Prisma.ExpenseSelect;

type SelectedRow = Prisma.ExpenseGetPayload<{ select: typeof PUBLIC_EXPENSE_SELECT }>;
type SelectedDetailRow = Prisma.ExpenseGetPayload<{ select: typeof PUBLIC_EXPENSE_DETAIL_SELECT }>;

// Compile-time proof the selects feed the mapper (a select edit that breaks it fails typecheck here).
type _ListFeedsMapper = SelectedRow & { hasReceipt: boolean } extends PublicExpenseRow ? true : never;
type _DetailFeedsMapper = SelectedDetailRow & { hasReceipt: boolean } extends PublicExpenseRow ? true : never;
const _assertList: _ListFeedsMapper = true;
const _assertDetail: _DetailFeedsMapper = true;
void _assertList;
void _assertDetail;

export interface PublicExpensePage {
  rows: PublicExpenseRow[];
  nextCursor: string | null;
  hasMore: boolean;
}

type ListQuery = Pick<
  ListPublicExpensesQueryDto,
  'date_from' | 'date_to' | 'category_id' | 'merchant' | 'project_id' | 'search' | 'limit' | 'cursor'
>;

const utcDay = (d: string): Date => new Date(`${d}T00:00:00.000Z`);
const CURSOR_ID = /^[0-9A-Za-z-]{1,64}$/;

/**
 * One page of the account's expenses, `date desc, id desc`, keyset-paginated over `(date, id)`:
 * the cursor is the last row's `(date, id)` and the next page is every row strictly after it in
 * that order. Fetches `limit + 1` rows to know `has_more` without a count.
 */
export async function listPublicExpenses(prisma: PrismaService, accountId: string, q: ListQuery): Promise<PublicExpensePage> {
  const limit = q.limit ?? PUBLIC_EXPENSES_DEFAULT_LIMIT;

  const where: Prisma.ExpenseWhereInput = { accountId, isDeleted: false, isPlanned: false };
  const and: Prisma.ExpenseWhereInput[] = [];

  if (q.date_from || q.date_to) {
    const date: Prisma.DateTimeFilter = {};
    if (q.date_from) date.gte = utcDay(q.date_from);
    if (q.date_to) date.lte = utcDay(q.date_to);
    where.date = date;
  }
  if (q.category_id) where.categoryId = q.category_id;
  if (q.merchant) where.merchant = { contains: q.merchant, mode: 'insensitive' };
  if (q.project_id) where.projectExpenses = { some: { projectId: q.project_id, isDeleted: false } };
  if (q.search) {
    and.push({
      OR: [
        { description: { contains: q.search, mode: 'insensitive' } },
        { notes: { contains: q.search, mode: 'insensitive' } },
      ],
    });
  }
  if (q.cursor !== undefined) {
    const [cDate, cId] = decodeCursor(q.cursor, 2);
    if (!isDateOnly(cDate) || !CURSOR_ID.test(cId)) throw invalidCursor();
    const d = utcDay(cDate);
    and.push({ OR: [{ date: { lt: d } }, { date: d, id: { lt: cId } }] });
  }
  if (and.length > 0) where.AND = and;

  const fetched = await prisma.expense.findMany({
    where,
    select: PUBLIC_EXPENSE_SELECT,
    orderBy: [{ date: 'desc' }, { id: 'desc' }],
    take: limit + 1,
  });

  const hasMore = fetched.length > limit;
  const page = hasMore ? fetched.slice(0, limit) : fetched;
  const last = page[page.length - 1];
  const nextCursor = hasMore && last ? encodeCursor([last.date.toISOString().slice(0, 10), last.id]) : null;

  return { rows: await attachReceiptFlags(prisma, accountId, page), nextCursor, hasMore };
}

/**
 * One live, non-planned expense of the account by its SERVER id (never `clientId`), with line
 * items. Anything else — missing, deleted, planned, another account's — is `404 not_found`, so
 * the response never tells which.
 */
export async function getPublicExpense(prisma: PrismaService, accountId: string, id: string): Promise<PublicExpenseRow> {
  const row = await prisma.expense.findFirst({
    where: { id, accountId, isDeleted: false, isPlanned: false },
    select: PUBLIC_EXPENSE_DETAIL_SELECT,
  });
  if (!row) throw new PublicApiError(404, 'not_found', 'Expense not found.');
  const [withFlag] = await attachReceiptFlags(prisma, accountId, [row]);
  return withFlag;
}

/** Adds `hasReceipt` from `receiptImage IS NOT NULL` in one query for the whole page; never loads the bytes. */
export async function attachReceiptFlags<T extends { id: string }>(
  prisma: PrismaService,
  accountId: string,
  rows: T[],
): Promise<Array<T & { hasReceipt: boolean }>> {
  if (rows.length === 0) return [];
  const withReceipt = await prisma.expense.findMany({
    where: { accountId, id: { in: rows.map((r) => r.id) }, receiptImage: { not: null } },
    select: { id: true },
  });
  const ids = new Set(withReceipt.map((r) => r.id));
  return rows.map((r) => ({ ...r, hasReceipt: ids.has(r.id) }));
}
