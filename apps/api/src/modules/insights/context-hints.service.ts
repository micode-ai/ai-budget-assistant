import { runRedacted } from '../../common/privacy/privacy-context';
import { createHash } from 'crypto';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { buildChatCacheKey, getChatCacheVersion } from '../../common/cache/chat-cache-key';
import type {
  ContextHintsResponse,
  MirrorPair,
  OtherAccountMerchant,
  RecurringCandidate,
  SimilarCategoryPair,
  UnusedCategory,
} from '@budget/shared-types';
import {
  MIRROR_PAIR_LOOKBACK_DAYS,
  OTHER_ACCOUNT_LOOKBACK_DAYS,
  RECURRING_LOOKBACK_DAYS,
  findMirrorPairs,
  findOtherAccountMerchants,
  findRecurringCandidates,
  findSimilarCategoryPairs,
  findUnusedCategories,
} from './context-hints.util';
import { TRANSFER_PAIR_WINDOW_DAYS } from '../import-bank/own-transfer-matcher.util';

const CACHE_TTL_SEC = 600;
const DAY_MS = 24 * 60 * 60 * 1000;
/** Bumped when the account-part shape changes, so an older cached shape is never read. */
const ACCOUNT_PART_PARAMS = '{"v":2}';

interface AccountPart {
  similarCategories: SimilarCategoryPair[];
  recurringCandidates: RecurringCandidate[];
  unusedCategories: UnusedCategory[];
}

interface UserFacts {
  mirrorPairs: MirrorPair[];
  otherAccountMerchants: OtherAccountMerchant[];
  currentAccountHasTransactions: boolean;
  otherAccountsHaveTransactions: boolean;
}

const EMPTY_ACCOUNT_PART: AccountPart = { similarCategories: [], recurringCandidates: [], unusedCategories: [] };

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function isAccountPart(v: unknown): v is AccountPart {
  return (
    isPlainObject(v) &&
    Array.isArray(v.similarCategories) &&
    Array.isArray(v.recurringCandidates) &&
    Array.isArray(v.unusedCategories)
  );
}

function isUserFacts(v: unknown): v is UserFacts {
  return (
    isPlainObject(v) &&
    Array.isArray(v.mirrorPairs) &&
    Array.isArray(v.otherAccountMerchants) &&
    typeof v.currentAccountHasTransactions === 'boolean' &&
    typeof v.otherAccountsHaveTransactions === 'boolean'
  );
}

export interface HintsQuery {
  from?: string;
  to?: string;
  exclude: string[];
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

function parseRange(from?: string, to?: string): { gte: Date; lte: Date } | null {
  if (!from || !to || !ISO_DAY.test(from) || !ISO_DAY.test(to)) return null;
  const gte = new Date(`${from}T00:00:00.000Z`);
  const lte = new Date(`${to}T23:59:59.999Z`);
  if (Number.isNaN(gte.getTime()) || Number.isNaN(lte.getTime()) || gte > lte) return null;
  return { gte, lte };
}

/**
 * Context hints: cheap, deterministic nudges, no LLM. Three parts, each cached 600 s:
 * - account part (H4 similar categories, H9 recurring candidates, H11 unused categories),
 *   keyed by the account's chat-cache version, which every expense/budget/category write bumps;
 * - range user part (H2 other accounts active in the range);
 * - range-free user part "user2" (H8 mirror pairs, H15 other-account merchants, H3/H5 activity facts).
 * Encryption on the current account is checked BEFORE any cache read: enabling it does
 * not bump the chat version, so a cached plaintext result must never be served afterwards.
 */
@Injectable()
export class ContextHintsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
  ) {}

  async getHints(
    accountId: string,
    user: { id: string; currencyCode: string },
    q: HintsQuery,
  ): Promise<ContextHintsResponse> {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
      select: { encryptionTier: true },
    });
    const encrypted = (account?.encryptionTier ?? 0) >= 1;
    const [accountPart, otherAccountsActive, facts] = await Promise.all([
      this.accountPart(accountId, user.currencyCode, encrypted),
      this.otherAccountsActive(accountId, user.id, q),
      this.userFacts(accountId, user.id, q.exclude, encrypted),
    ]);
    return { accountId, ...accountPart, otherAccountsActive, ...facts };
  }

  private async accountPart(accountId: string, currencyCode: string, encrypted: boolean): Promise<AccountPart> {
    if (encrypted) return EMPTY_ACCOUNT_PART;

    const version = await getChatCacheVersion(this.cache, accountId);
    const key = buildChatCacheKey('hints', accountId, version, currencyCode, ACCOUNT_PART_PARAMS);
    const cached = await this.cache.get<unknown>(key);
    if (isAccountPart(cached)) return cached;

    const now = new Date();
    const [similarCategories, recurringCandidates, unusedCategories] = await runRedacted(() =>
      Promise.all([
        this.similarCategories(accountId),
        this.recurringCandidates(accountId, now),
        this.unusedCategories(accountId, now),
      ]),
    );
    const result: AccountPart = { similarCategories, recurringCandidates, unusedCategories };
    await this.cache.set(key, result, CACHE_TTL_SEC);
    return result;
  }

  private async similarCategories(accountId: string): Promise<SimilarCategoryPair[]> {
    const [categories, groups] = await Promise.all([
      this.prisma.category.findMany({
        where: { accountId, isDeleted: false },
        select: { id: true, name: true, type: true },
      }),
      this.prisma.expense.groupBy({
        by: ['categoryId', 'merchant'],
        where: { accountId, isDeleted: false, isPlanned: false, isSplitReceivable: false, categoryId: { not: null } },
        _count: { _all: true },
      }),
    ]);
    return findSimilarCategoryPairs(
      categories,
      groups.map((g) => ({ categoryId: g.categoryId as string, merchant: g.merchant, count: g._count._all })),
    );
  }

  /** H9: monthly charges from one merchant that are neither a recurring series nor a tracked subscription. */
  private async recurringCandidates(accountId: string, now: Date): Promise<RecurringCandidate[]> {
    const [rows, subs] = await Promise.all([
      this.prisma.expense.findMany({
        where: {
          accountId,
          isDeleted: false,
          isPlanned: false,
          isSplitReceivable: false,
          isRecurring: false,
          recurringId: null,
          AND: [{ merchant: { not: null } }, { merchant: { not: '' } }],
          date: { gte: new Date(now.getTime() - RECURRING_LOOKBACK_DAYS * DAY_MS) },
        },
        select: { id: true, merchant: true, amount: true, currencyCode: true, date: true },
      }),
      this.prisma.userSubscription.findMany({
        where: { accountId, isActive: true },
        select: { name: true },
      }),
    ]);
    return findRecurringCandidates(
      rows
        .filter((r) => (r.merchant ?? '').trim() !== '')
        .map((r) => ({
          id: r.id,
          merchant: r.merchant as string,
          amount: Number(r.amount),
          currencyCode: r.currencyCode,
          date: r.date,
        })),
      subs.map((s) => s.name),
      now,
    );
  }

  /** H11: user-created categories nobody has used in six months. */
  private async unusedCategories(accountId: string, now: Date): Promise<UnusedCategory[]> {
    const [categories, expenseUse, incomeUse, splitUse, allocations, subs, rules] = await Promise.all([
      // Same visible set as CategoriesService: global system rows + this account's own.
      this.prisma.category.findMany({
        where: { OR: [{ isSystem: true }, { accountId }], isDeleted: false },
        select: { id: true, type: true, isSystem: true, systemKey: true, parentId: true, createdAt: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.expense.groupBy({
        by: ['categoryId'],
        where: { accountId, isDeleted: false, isPlanned: false, categoryId: { not: null } },
        _max: { date: true },
      }),
      this.prisma.income.groupBy({
        by: ['categoryId'],
        where: { accountId, isDeleted: false, categoryId: { not: null } },
        _max: { date: true },
      }),
      // Latest use per category through a live split of a live, non-planned expense,
      // aggregated in SQL (dated by the expense) rather than loading every split.
      this.prisma.$queryRaw<{ category_id: string; last_used: Date | null }[]>(Prisma.sql`
        SELECT s.category_id, MAX(e.date) AS last_used
        FROM expense_category_splits s
        JOIN expenses e ON e.id = s.expense_id
        WHERE e.account_id = ${accountId}
          AND NOT e.is_deleted
          AND NOT e.is_planned
          AND NOT s.is_deleted
        GROUP BY s.category_id`),
      this.prisma.budgetCategory.findMany({
        where: { isDeleted: false, budget: { accountId, isActive: true, isDeleted: false } },
        select: { categoryId: true },
      }),
      this.prisma.userSubscription.findMany({
        where: { accountId, isActive: true, categoryId: { not: null } },
        select: { categoryId: true },
      }),
      this.prisma.merchantCategoryRule.findMany({
        where: { accountId },
        select: { categoryId: true },
      }),
    ]);

    const lastUsed = new Map<string, Date>();
    const use = (categoryId: string | null, date: Date | null | undefined) => {
      if (!categoryId || !date) return;
      const prev = lastUsed.get(categoryId);
      if (!prev || date > prev) lastUsed.set(categoryId, date);
    };
    for (const g of expenseUse) use(g.categoryId, g._max?.date);
    for (const g of incomeUse) use(g.categoryId, g._max?.date);
    for (const s of splitUse) use(s.category_id, s.last_used ? new Date(s.last_used) : null);

    const pinned = new Set<string>([
      ...allocations.map((a) => a.categoryId),
      ...subs.map((s) => s.categoryId).filter((id): id is string => !!id),
      ...rules.map((r) => r.categoryId),
    ]);
    return findUnusedCategories(categories, lastUsed, pinned, now);
  }

  private async otherAccountsActive(accountId: string, userId: string, q: HintsQuery): Promise<boolean> {
    const range = parseRange(q.from, q.to);
    if (!range) return false;
    // The answer excludes the CURRENT account, so the key must carry it — without it
    // account A's answer was served on account B for the TTL. The exclude list is
    // keyed by a short stable hash of its sorted ids, not the raw ids.
    const key = `hints:user:${userId}:${accountId}:${q.from}:${q.to}:${excludeHash(q.exclude)}`;
    const cached = await this.cache.get<boolean>(key);
    if (typeof cached === 'boolean') return cached;
    const active = await this.computeOtherActive(accountId, userId, q, range);
    await this.cache.set(key, active, CACHE_TTL_SEC);
    return active;
  }

  private async computeOtherActive(
    accountId: string,
    userId: string,
    q: HintsQuery,
    range: { gte: Date; lte: Date },
  ): Promise<boolean> {
    const memberships = await this.prisma.accountMember.findMany({
      where: { userId, account: { deletedAt: null } },
      select: { account: { select: { id: true, encryptionTier: true } } },
    });
    // Same rule as AllAccountsService: only tier >= 2 is left out of the
    // all-accounts total, so H2 fires exactly when that total would differ.
    const ids = countedOtherAccountIds(memberships, accountId, q.exclude);
    if (ids.length === 0) return false;

    const where = { accountId: { in: ids }, isDeleted: false, date: range };
    const [expense, income] = await Promise.all([
      this.prisma.expense.findFirst({ where: { ...where, isPlanned: false }, select: { id: true } }),
      this.prisma.income.findFirst({ where, select: { id: true } }),
    ]);
    return Boolean(expense || income);
  }

  private async userFacts(accountId: string, userId: string, exclude: string[], encrypted: boolean): Promise<UserFacts> {
    // The facts read no names, so an encrypted account still gets them — but never from
    // a cache entry that may carry mirror pairs written before encryption was enabled.
    if (encrypted) {
      const memberships = await this.memberships(userId);
      return { mirrorPairs: [], otherAccountMerchants: [], ...(await this.activityFacts(accountId, memberships, exclude)) };
    }
    const key = `hints:user2:${userId}:${accountId}:${excludeHash(exclude)}`;
    const cached = await this.cache.get<unknown>(key);
    if (isUserFacts(cached)) return cached;

    const memberships = await this.memberships(userId);
    const [mirrorPairs, otherAccountMerchants, facts] = await Promise.all([
      this.mirrorPairs(accountId, memberships, exclude),
      this.otherAccountMerchants(accountId, memberships),
      this.activityFacts(accountId, memberships, exclude),
    ]);
    const result: UserFacts = { mirrorPairs, otherAccountMerchants, ...facts };
    await this.cache.set(key, result, CACHE_TTL_SEC);
    return result;
  }

  private memberships(userId: string) {
    return this.prisma.accountMember.findMany({
      where: { userId, account: { deletedAt: null } },
      select: {
        role: true,
        account: { select: { id: true, name: true, encryptionTier: true, tripStatus: true, archivedAt: true } },
      },
    });
  }

  /** H3/H5: does the current account, and do the counted other accounts, hold any transaction at all. */
  private async activityFacts(
    accountId: string,
    memberships: MembershipRow[],
    exclude: string[],
  ): Promise<Omit<UserFacts, 'mirrorPairs' | 'otherAccountMerchants'>> {
    const ids = countedOtherAccountIds(memberships, accountId, exclude);
    const anyIn = async (accountFilter: string | { in: string[] }) => {
      const [expense, income] = await Promise.all([
        this.prisma.expense.findFirst({ where: { accountId: accountFilter, isDeleted: false, isPlanned: false }, select: { id: true } }),
        this.prisma.income.findFirst({ where: { accountId: accountFilter, isDeleted: false }, select: { id: true } }),
      ]);
      return Boolean(expense || income);
    };
    const [currentAccountHasTransactions, otherAccountsHaveTransactions] = await Promise.all([
      anyIn(accountId),
      ids.length > 0 ? anyIn({ in: ids }) : Promise.resolve(false),
    ]);
    return { currentAccountHasTransactions, otherAccountsHaveTransactions };
  }

  /**
   * H15: merchants booked almost only on another account. Only accounts the user can write to,
   * unencrypted (tier 0, the merchant is readable) and not archived take part, the current account
   * included — a hint whose action is a move needs both ends writable. The all-accounts exclusion
   * list is a view preference and does not apply.
   */
  private async otherAccountMerchants(accountId: string, memberships: MembershipRow[]): Promise<OtherAccountMerchant[]> {
    const eligible = memberships.filter(
      (m) => m.role !== 'viewer' && (m.account.encryptionTier ?? 0) === 0 && m.account.tripStatus !== 'archived' && !m.account.archivedAt,
    );
    if (!eligible.some((m) => m.account.id === accountId) || eligible.length < 2) return [];
    const names = new Map(eligible.map((m) => [m.account.id, m.account.name]));
    const groups = await this.prisma.expense.groupBy({
      by: ['accountId', 'merchant'],
      where: {
        accountId: { in: [...names.keys()] },
        isDeleted: false,
        isPlanned: false,
        isDebt: false,
        isSplitReceivable: false,
        source: { not: 'group' },
        merchant: { not: null },
        date: { gte: new Date(Date.now() - OTHER_ACCOUNT_LOOKBACK_DAYS * DAY_MS) },
      },
      _count: { _all: true },
      _max: { date: true },
    });
    return findOtherAccountMerchants(
      groups
        .filter((g) => g.merchant)
        .map((g) => ({
          accountId: g.accountId,
          merchant: g.merchant as string,
          count: g._count._all,
          latest: g._max.date ?? new Date(0),
        })),
      accountId,
      names,
    );
  }

  /**
   * H8: an expense in one account and an income in another of the same amount, days apart.
   * Only non-viewer, unencrypted (tier 0), not-archived, not-excluded accounts take part,
   * and the current account must be one of them.
   */
  private async mirrorPairs(accountId: string, memberships: MembershipRow[], exclude: string[]): Promise<MirrorPair[]> {
    const excluded = new Set(exclude);
    const eligible = memberships.filter(
      (m) =>
        m.role !== 'viewer' &&
        (m.account.encryptionTier ?? 0) === 0 &&
        m.account.tripStatus !== 'archived' &&
        !m.account.archivedAt &&
        !excluded.has(m.account.id),
    );
    if (!eligible.some((m) => m.account.id === accountId) || eligible.length < 2) return [];
    const names = new Map(eligible.map((m) => [m.account.id, m.account.name]));
    const ids = [...names.keys()];
    const since = new Date(Date.now() - MIRROR_PAIR_LOOKBACK_DAYS * DAY_MS);
    const base = {
      accountId: { in: ids },
      isDeleted: false,
      isDebt: false,
      isSplitReceivable: false,
      date: { gte: since },
    };
    const select = {
      id: true,
      clientId: true,
      accountId: true,
      date: true,
      amount: true,
      currencyCode: true,
      description: true,
    } as const;

    const incomes = await this.prisma.income.findMany({
      where: { ...base, isDebtRepayment: false, NOT: { clientId: { startsWith: 'transfer-income-' } } },
      select,
    });
    if (incomes.length === 0) return [];
    const expenses = await this.prisma.expense.findMany({
      where: {
        ...base,
        isPlanned: false,
        // A shared-group share row (ABA-660) belongs to the group's budget mirror, which re-syncs
        // and deletes it: H8 never pairs it, so the mirror action can never delete it.
        source: { not: 'group' },
        amount: { in: [...new Set(incomes.map((r) => Number(r.amount)))] },
        currencyCode: { in: [...new Set(incomes.map((r) => r.currencyCode))] },
      },
      select,
    });
    // Recorded transfers between the same eligible accounts: a covered pair is not offered
    // again. The window starts TRANSFER_PAIR_WINDOW_DAYS before the row lookback so a
    // transfer dated just before the oldest row still counts.
    const transfers = await this.prisma.accountTransfer.findMany({
      where: {
        isDeleted: false,
        fromAccountId: { in: ids },
        toAccountId: { in: ids },
        date: { gte: new Date(since.getTime() - TRANSFER_PAIR_WINDOW_DAYS * DAY_MS) },
      },
      select: {
        fromAccountId: true,
        fromCurrency: true,
        fromAmount: true,
        toAccountId: true,
        toCurrency: true,
        toAmount: true,
        date: true,
      },
    });
    const toIn = (r: (typeof incomes)[number]) => ({
      id: r.id,
      clientId: r.clientId ?? null,
      accountId: r.accountId,
      accountName: names.get(r.accountId) ?? '',
      date: r.date,
      amount: Number(r.amount),
      currencyCode: r.currencyCode,
      description: r.description ?? null,
    });
    return findMirrorPairs(
      expenses.map(toIn),
      incomes.map(toIn),
      accountId,
      transfers.map((t) => ({ ...t, fromAmount: Number(t.fromAmount), toAmount: Number(t.toAmount) })),
    );
  }
}

type MembershipRow = Awaited<ReturnType<ContextHintsService['memberships']>>[number];

/**
 * The all-accounts rule (same as AllAccountsService): memberships minus the current
 * account and the exclusion list; only tier >= 2 is left out.
 */
function countedOtherAccountIds(
  memberships: { account: { id: string; encryptionTier: number | null } }[],
  accountId: string,
  exclude: string[],
): string[] {
  const excluded = new Set(exclude);
  return memberships
    .map((m) => m.account)
    .filter((a) => a.id !== accountId && (a.encryptionTier ?? 0) < 2 && !excluded.has(a.id))
    .map((a) => a.id);
}

function excludeHash(exclude: string[]): string {
  return createHash('sha1').update([...exclude].sort().join(',')).digest('hex').slice(0, 16);
}
