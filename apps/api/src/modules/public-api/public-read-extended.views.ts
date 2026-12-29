import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../database/prisma.service';
import type { DebtsService } from '../debts/debts.service';
import type { PriceHistoryService } from '../price-history/price-history.service';
import { decodeCursor, encodeCursor, invalidCursor } from './cursor.util';
import { isDateOnly } from './dto/public-expense.dto';
import { PublicApiError } from './public-api-error';
import {
  DEBT_TIER1_ENCRYPTED_FIELDS,
  PROJECT_TIER1_ENCRYPTED_FIELDS,
  TAG_TIER1_ENCRYPTED_FIELDS,
} from './public-encryption-fields';
import { CURSOR_ID, dateRangeFilter } from './list-feed.util';

/**
 * Read views beyond the `/public/v1` REST set (ABA-989): receipt lines and prices, tags, projects,
 * debts, shopping lists and savings goals. Same contract as `public-read.views.ts` — plain functions
 * of (data source, account, encryption tier, query), account-scoped by the account the authorizer
 * returned, tier-1 masking per `public-encryption-fields.ts`. Both the MCP tools and the `/public/v1`
 * routes of ABA-991 answer through these functions, so the two surfaces return the same JSON.
 * Design: docs/superpowers/specs/2026-12-21-mcp-read-expansion-design.md.
 */

/** No result carries more rows than this (the public list maximum). */
const MAX_ROWS = 200;
/** How many matching lines `searchReceiptItems` sums for its totals before it stops and says so. */
export const ITEM_TOTALS_SCAN_CAP = 5000;

const money = (d: Prisma.Decimal | number): string => (typeof d === 'number' ? d.toFixed(2) : d.toFixed(2));
const day = (d: Date | null | undefined): string | null => (d ? d.toISOString().slice(0, 10) : null);

/**
 * Item descriptions, merchants and the canonical product name (derived from the description) are
 * tier-1 text. Serving or searching them at tier 1 would be the oracle `readPublicExpenseList`
 * already refuses, so the whole item/price surface is refused rather than answered empty.
 */
function refuseEncryptedItems(tier: number): void {
  if (tier >= 1) {
    throw new PublicApiError(
      403,
      'account_encrypted',
      'This account is end-to-end encrypted: receipt line items and product prices are not available.',
    );
  }
}

// ── receipt lines ───────────────────────────────────────────────────────────

export interface ReceiptItemSearchQuery {
  search: string;
  date_from?: string;
  date_to?: string;
  limit: number;
  cursor?: string;
}

export interface PublicReceiptItem {
  id: string;
  expense_id: string;
  date: string;
  merchant: string | null;
  description: string;
  product: string | null;
  quantity: string;
  unit_price: string;
  total_price: string;
  line_discount: string;
  paid: string;
  currency: string;
}

export interface PublicReceiptItemSearch {
  data: PublicReceiptItem[];
  next_cursor: string | null;
  has_more: boolean;
  /** Over every matching line, not only this page: one entry per currency. */
  totals: Array<{ currency: string; paid: string; quantity: string; lines: number }>;
  /** True when more than ITEM_TOTALS_SCAN_CAP lines matched and the totals cover only the newest of them. */
  totals_truncated: boolean;
}

/** How many `|`-separated alternatives one receipt search may carry. */
export const RECEIPT_SEARCH_MAX_TERMS = 8;

/**
 * The alternatives of a receipt search: `benzyna|paliwo|fuel` matches a line containing any of them.
 * Receipt text is in the language of the receipt, so a caller (an AI assistant above all) asking in another
 * language needs the original word and its synonyms in one call — a single translated word found nothing
 * on Polish receipts and was read as "no such spending". Terms shorter than 2 characters are dropped;
 * with none left the whole string is the one term.
 */
export function receiptSearchTerms(search: string): string[] {
  const terms = [...new Set(search.split('|').map((t) => t.trim()).filter((t) => t.length >= 2))];
  return terms.length ? terms.slice(0, RECEIPT_SEARCH_MAX_TERMS) : [search.trim()];
}

function itemWhere(accountId: string, q: Pick<ReceiptItemSearchQuery, 'search' | 'date_from' | 'date_to'>): Prisma.ExpenseItemWhereInput {
  const date = dateRangeFilter(q.date_from, q.date_to);
  return {
    isDeleted: false,
    // A planned expense is never spend; its lines are not purchases either.
    expense: { accountId, isDeleted: false, isPlanned: false, ...(date ? { date } : {}) },
    OR: receiptSearchTerms(q.search).flatMap((term) => [
      { description: { contains: term, mode: 'insensitive' as const } },
      { canonicalName: { contains: term, mode: 'insensitive' as const } },
    ]),
  };
}

function itemCursorWhere(cursor: string): Prisma.ExpenseItemWhereInput {
  const [cDate, cId] = decodeCursor(cursor, 2);
  if (!isDateOnly(cDate) || !CURSOR_ID.test(cId)) throw invalidCursor();
  const d = new Date(`${cDate}T00:00:00.000Z`);
  return { OR: [{ expense: { date: { lt: d } } }, { expense: { date: d }, id: { lt: cId } }] };
}

/**
 * Receipt lines whose description or canonical product name contains `search` (or any of its
 * `|`-separated alternatives, `receiptSearchTerms`), newest first,
 * keyset-paged over `(expense date, item id)`, with totals over all matches. `paid` is the line's
 * shelf price minus its own line discount (ABA-986); a receipt-level discount is not spread here.
 */
export async function searchReceiptItems(
  prisma: PrismaService,
  accountId: string,
  tier: number,
  q: ReceiptItemSearchQuery,
): Promise<PublicReceiptItemSearch> {
  refuseEncryptedItems(tier);
  const base = itemWhere(accountId, q);
  const pageWhere: Prisma.ExpenseItemWhereInput = q.cursor ? { AND: [base, itemCursorWhere(q.cursor)] } : base;
  const orderBy: Prisma.ExpenseItemOrderByWithRelationInput[] = [{ expense: { date: 'desc' } }, { id: 'desc' }];

  const [fetched, all] = await Promise.all([
    prisma.expenseItem.findMany({
      where: pageWhere,
      select: {
        id: true,
        expenseId: true,
        description: true,
        canonicalName: true,
        quantity: true,
        unitPrice: true,
        totalPrice: true,
        lineDiscount: true,
        expense: { select: { date: true, merchant: true, currencyCode: true } },
      },
      orderBy,
      take: q.limit + 1,
    }),
    prisma.expenseItem.findMany({
      where: base,
      select: { quantity: true, totalPrice: true, lineDiscount: true, expense: { select: { currencyCode: true } } },
      orderBy,
      take: ITEM_TOTALS_SCAN_CAP + 1,
    }),
  ]);

  const hasMore = fetched.length > q.limit;
  const page = hasMore ? fetched.slice(0, q.limit) : fetched;
  const last = page[page.length - 1];

  const sums = new Map<string, { paid: Prisma.Decimal; quantity: Prisma.Decimal; lines: number }>();
  for (const r of all.slice(0, ITEM_TOTALS_SCAN_CAP)) {
    const cur = r.expense.currencyCode;
    const s = sums.get(cur) ?? { paid: new Prisma.Decimal(0), quantity: new Prisma.Decimal(0), lines: 0 };
    s.paid = s.paid.plus(r.totalPrice).minus(r.lineDiscount ?? 0);
    s.quantity = s.quantity.plus(r.quantity);
    s.lines += 1;
    sums.set(cur, s);
  }

  return {
    data: page.map((r) => ({
      id: r.id,
      expense_id: r.expenseId,
      date: day(r.expense.date)!,
      merchant: r.expense.merchant ?? null,
      description: r.description,
      product: r.canonicalName ?? null,
      quantity: r.quantity.toFixed(3),
      unit_price: money(r.unitPrice),
      total_price: money(r.totalPrice),
      line_discount: money(r.lineDiscount ?? new Prisma.Decimal(0)),
      paid: money(r.totalPrice.minus(r.lineDiscount ?? 0)),
      currency: r.expense.currencyCode,
    })),
    next_cursor: hasMore && last ? encodeCursor([day(last.expense.date)!, last.id]) : null,
    has_more: hasMore,
    totals: [...sums.entries()]
      .sort((a, b) => b[1].lines - a[1].lines)
      .map(([currency, s]) => ({ currency, paid: money(s.paid), quantity: s.quantity.toFixed(3), lines: s.lines })),
    totals_truncated: all.length > ITEM_TOTALS_SCAN_CAP,
  };
}

// ── products and prices ─────────────────────────────────────────────────────

export interface PublicProductList {
  data: Array<{ product: string; purchase_count: number; last_bought: string }>;
  /** How many products matched before the MAX_ROWS cut. */
  total: number;
}

/** Products the account has bought (canonical names, merges and ignores applied), most bought first. */
export async function readProductList(
  priceHistory: Pick<PriceHistoryService, 'listProducts'>,
  accountId: string,
  tier: number,
  search: string | undefined,
): Promise<PublicProductList> {
  refuseEncryptedItems(tier);
  const needle = search?.trim().toLowerCase();
  const rows = (await priceHistory.listProducts(accountId)).filter(
    (p) => !needle || p.canonicalName.toLowerCase().includes(needle) || p.rawNames.some((n) => n.toLowerCase().includes(needle)),
  );
  return {
    data: rows.slice(0, MAX_ROWS).map((p) => ({ product: p.canonicalName, purchase_count: p.purchaseCount, last_bought: p.lastSeen })),
    total: rows.length,
  };
}

export interface PublicProductPriceHistory {
  product: string;
  currency: string;
  purchase_count: number;
  /** Latest unit price per store, cheapest first. */
  stores: Array<{ merchant: string; latest_price: string; latest_date: string }>;
  /** The newest MAX_ROWS price points, oldest first. */
  price_points: Array<{ date: string; merchant: string; unit_price: string; paid_unit_price: string | null }>;
  price_points_truncated: boolean;
}

/** One product's purchase history across stores, in the product's majority currency. */
export async function readProductPriceHistory(
  priceHistory: Pick<PriceHistoryService, 'getProductDetail'>,
  accountId: string,
  tier: number,
  product: string,
): Promise<PublicProductPriceHistory> {
  refuseEncryptedItems(tier);
  let detail: Awaited<ReturnType<PriceHistoryService['getProductDetail']>>;
  try {
    detail = await priceHistory.getProductDetail(accountId, product);
  } catch (err) {
    if (err instanceof Error && err.message === 'Not found') {
      throw new PublicApiError(404, 'not_found', 'No purchases of this product. Use a `product` value from list_products.');
    }
    throw err;
  }
  const points = detail.pricePoints;
  const kept = points.length > MAX_ROWS ? points.slice(points.length - MAX_ROWS) : points;
  return {
    product: detail.canonicalName,
    currency: detail.currency,
    purchase_count: detail.purchaseCount,
    stores: detail.stores.map((s) => ({ merchant: s.merchantName, latest_price: money(s.latestPrice), latest_date: s.latestDate })),
    price_points: kept.map((p) => ({
      date: p.date,
      merchant: p.merchant,
      unit_price: money(p.price),
      paid_unit_price: p.paidPrice !== undefined ? money(p.paidPrice) : null,
    })),
    price_points_truncated: points.length > MAX_ROWS,
  };
}

// ── tags and projects ───────────────────────────────────────────────────────

export interface PublicTagList {
  data: Array<{ id: string; name: string | null; color: string | null; icon: string | null; usage_count: number }>;
  encrypted_fields: readonly string[];
}

/** The account's live tags, most used first. Tier 1: names are null. */
export async function readTagList(prisma: PrismaService, accountId: string, tier: number): Promise<PublicTagList> {
  const rows = await prisma.tag.findMany({
    where: { accountId, isDeleted: false },
    select: { id: true, name: true, color: true, icon: true, usageCount: true },
    orderBy: [{ usageCount: 'desc' }, { id: 'asc' }],
    take: MAX_ROWS,
  });
  const encrypted = tier >= 1;
  return {
    data: rows.map((t) => ({ id: t.id, name: encrypted ? null : t.name, color: t.color ?? null, icon: t.icon ?? null, usage_count: t.usageCount })),
    encrypted_fields: encrypted ? TAG_TIER1_ENCRYPTED_FIELDS : [],
  };
}

export interface PublicProjectList {
  data: Array<{
    id: string;
    name: string | null;
    color: string | null;
    icon: string | null;
    start_date: string | null;
    end_date: string | null;
    budget: string | null;
    currency: string | null;
    archived: boolean;
  }>;
  encrypted_fields: readonly string[];
}

/** The account's live projects (archived ones on request), newest first. Tier 1: names are null. */
export async function readProjectList(
  prisma: PrismaService,
  accountId: string,
  tier: number,
  includeArchived: boolean,
): Promise<PublicProjectList> {
  const rows = await prisma.project.findMany({
    where: { accountId, isDeleted: false, ...(includeArchived ? {} : { isArchived: false }) },
    select: { id: true, name: true, color: true, icon: true, startDate: true, endDate: true, budget: true, currencyCode: true, isArchived: true },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: MAX_ROWS,
  });
  const encrypted = tier >= 1;
  return {
    data: rows.map((p) => ({
      id: p.id,
      name: encrypted ? null : p.name,
      color: p.color ?? null,
      icon: p.icon ?? null,
      start_date: day(p.startDate),
      end_date: day(p.endDate),
      budget: p.budget ? money(p.budget) : null,
      currency: p.currencyCode ?? null,
      archived: p.isArchived,
    })),
    encrypted_fields: encrypted ? PROJECT_TIER1_ENCRYPTED_FIELDS : [],
  };
}

// ── debts ───────────────────────────────────────────────────────────────────

type DebtSummary = Awaited<ReturnType<DebtsService['getDebtSummary']>>;
type DebtEntry = DebtSummary['lent'][number] | DebtSummary['borrowed'][number];

export interface PublicDebt {
  id: string;
  direction: 'lent' | 'borrowed';
  contact_name: string | null;
  description: string | null;
  amount: string;
  repaid: string;
  remaining: string;
  currency: string;
  status: 'active' | 'paid' | 'overdue';
  date: string;
  due_date: string | null;
  repayments: Array<{ id: string; amount: string; date: string; description: string | null }>;
}

export interface PublicDebtSummary {
  data: PublicDebt[];
  /** Per currency — never one figure across currencies. */
  totals: Array<{ currency: string; lent_remaining: string; borrowed_remaining: string }>;
  encrypted_fields: readonly string[];
  /** How many debts there are before the MAX_ROWS cut (open ones are kept first). */
  total: number;
}

/**
 * Money lent and borrowed with repayments, as the app's Debts screen computes it
 * (`DebtsService.getDebtSummary`). Open debts first, then paid ones, each newest first.
 * Tier 1: counterparty names and descriptions are null.
 */
export async function readDebtSummary(
  debts: Pick<DebtsService, 'getDebtSummary'>,
  accountId: string,
  tier: number,
  includePaid: boolean,
): Promise<PublicDebtSummary> {
  const s = await debts.getDebtSummary(accountId);
  const encrypted = tier >= 1;
  const all: DebtEntry[] = [...s.lent, ...s.borrowed];

  const totals = new Map<string, { lent: number; borrowed: number }>();
  for (const d of all) {
    const t = totals.get(d.currencyCode) ?? { lent: 0, borrowed: 0 };
    if (d.type === 'lent') t.lent += d.remainingAmount;
    else t.borrowed += d.remainingAmount;
    totals.set(d.currencyCode, t);
  }

  const shown = all
    .filter((d) => includePaid || d.status !== 'paid')
    .sort((a, b) => Number(a.status === 'paid') - Number(b.status === 'paid') || b.date.getTime() - a.date.getTime());

  return {
    data: shown.slice(0, MAX_ROWS).map((d) => ({
      id: d.id,
      direction: d.type,
      contact_name: encrypted || d.contactName === 'Unknown' ? null : d.contactName,
      description: encrypted ? null : d.description ?? null,
      amount: money(d.originalAmount),
      repaid: money(d.totalRepaid),
      remaining: money(d.remainingAmount),
      currency: d.currencyCode,
      status: d.status,
      date: day(d.date)!,
      due_date: day(d.dueDate),
      repayments: d.repayments.map((r) => ({
        id: r.id,
        amount: money(r.amount),
        date: day(r.date)!,
        description: encrypted ? null : r.description ?? null,
      })),
    })),
    totals: [...totals.entries()].map(([currency, t]) => ({ currency, lent_remaining: money(t.lent), borrowed_remaining: money(t.borrowed) })),
    encrypted_fields: encrypted ? DEBT_TIER1_ENCRYPTED_FIELDS : [],
    total: shown.length,
  };
}

// ── shopping lists ──────────────────────────────────────────────────────────

export interface PublicShoppingListSummary {
  id: string;
  name: string;
  is_default: boolean;
  archived: boolean;
  budget_cap: string | null;
  items_total: number;
  items_checked: number;
}

/** The account's shopping lists (archived ones on request), with item counts. */
export async function readShoppingLists(
  prisma: PrismaService,
  accountId: string,
  includeArchived: boolean,
): Promise<{ data: PublicShoppingListSummary[] }> {
  const lists = await prisma.shoppingList.findMany({
    where: { accountId, isDeleted: false, ...(includeArchived ? {} : { isArchived: false }) },
    select: { id: true, name: true, isDefault: true, isArchived: true, budgetCap: true },
    orderBy: [{ isDefault: 'desc' }, { sortOrder: 'asc' }, { createdAt: 'desc' }],
    take: MAX_ROWS,
  });
  const counts = lists.length
    ? await prisma.shoppingListItem.groupBy({
        by: ['shoppingListId', 'isChecked'],
        where: { accountId, isDeleted: false, shoppingListId: { in: lists.map((l) => l.id) } },
        _count: { _all: true },
      })
    : [];
  return {
    data: lists.map((l) => {
      const mine = counts.filter((c) => c.shoppingListId === l.id);
      return {
        id: l.id,
        name: l.name,
        is_default: l.isDefault,
        archived: l.isArchived,
        budget_cap: l.budgetCap ? money(l.budgetCap) : null,
        items_total: mine.reduce((n, c) => n + c._count._all, 0),
        items_checked: mine.filter((c) => c.isChecked).reduce((n, c) => n + c._count._all, 0),
      };
    }),
  };
}

export interface PublicShoppingList extends Omit<PublicShoppingListSummary, 'items_total' | 'items_checked'> {
  items: Array<{ id: string; label: string; product: string | null; quantity: string; unit_price: string | null; note: string | null; link: string | null; has_photo: boolean; checked: boolean }>;
  items_total: number;
  items_truncated: boolean;
}

/**
 * One shopping list with its items (unchecked first, in the list's order). No id → the account's
 * default list, else its first live one. Missing, deleted or another account's → 404.
 */
export async function readShoppingList(prisma: PrismaService, accountId: string, id: string | undefined): Promise<PublicShoppingList> {
  const list = await prisma.shoppingList.findFirst({
    where: { accountId, isDeleted: false, ...(id ? { id } : { isArchived: false }) },
    select: { id: true, name: true, isDefault: true, isArchived: true, budgetCap: true },
    orderBy: [{ isDefault: 'desc' }, { sortOrder: 'asc' }, { createdAt: 'desc' }],
  });
  if (!list) throw new PublicApiError(404, 'not_found', id ? 'Shopping list not found.' : 'This account has no shopping list.');
  const items = await prisma.shoppingListItem.findMany({
    where: { accountId, shoppingListId: list.id, isDeleted: false },
    select: { id: true, rawLabel: true, canonicalName: true, quantity: true, unitPrice: true, note: true, linkUrl: true, photoKey: true, isChecked: true },
    orderBy: [{ isChecked: 'asc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }],
    take: MAX_ROWS + 1,
  });
  const total = items.length > MAX_ROWS ? await prisma.shoppingListItem.count({ where: { accountId, shoppingListId: list.id, isDeleted: false } }) : items.length;
  return {
    id: list.id,
    name: list.name,
    is_default: list.isDefault,
    archived: list.isArchived,
    budget_cap: list.budgetCap ? money(list.budgetCap) : null,
    items: items.slice(0, MAX_ROWS).map((i) => ({
      id: i.id,
      label: i.rawLabel,
      product: i.canonicalName ?? null,
      quantity: i.quantity.toFixed(3),
      unit_price: i.unitPrice ? money(i.unitPrice) : null,
      note: i.note ?? null,
      link: i.linkUrl ?? null,
      has_photo: i.photoKey != null,
      checked: i.isChecked,
    })),
    items_total: total,
    items_truncated: total > MAX_ROWS,
  };
}

// ── savings goals ───────────────────────────────────────────────────────────

export interface PublicSavingsGoal {
  id: string;
  name: string;
  target: string;
  saved: string;
  remaining: string;
  progress_pct: number;
  currency: string;
  deadline: string;
  status: string;
}

/** The account's savings goals (active ones unless `include_closed`), nearest deadline first. */
export async function readSavingsGoals(
  prisma: PrismaService,
  accountId: string,
  includeClosed: boolean,
): Promise<{ data: PublicSavingsGoal[] }> {
  const rows = await prisma.savingsGoal.findMany({
    where: { accountId, ...(includeClosed ? {} : { status: 'active' }) },
    select: { id: true, name: true, targetAmount: true, currentAmount: true, currencyCode: true, deadline: true, status: true },
    orderBy: [{ deadline: 'asc' }, { id: 'asc' }],
    take: MAX_ROWS,
  });
  return {
    data: rows.map((g) => {
      const target = Number(g.targetAmount);
      const saved = Number(g.currentAmount);
      return {
        id: g.id,
        name: g.name,
        target: money(g.targetAmount),
        saved: money(g.currentAmount),
        remaining: money(Math.max(0, target - saved)),
        progress_pct: target > 0 ? Math.round((saved / target) * 1000) / 10 : 0,
        currency: g.currencyCode,
        deadline: day(g.deadline)!,
        status: g.status,
      };
    }),
  };
}
