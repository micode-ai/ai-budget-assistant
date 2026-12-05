import { createHash } from 'crypto';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { buildChatCacheKey, getChatCacheVersion } from '../../common/cache/chat-cache-key';
import type { ContextHintsResponse, SimilarCategoryPair } from '@budget/shared-types';
import { findSimilarCategoryPairs } from './context-hints.util';

const CACHE_TTL_SEC = 600;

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
 * Context hints (H4): cheap, deterministic nudges. The account-scoped part
 * (similar categories) is cached under the account's chat-cache version, which every
 * expense/budget/category write bumps; the user-scoped part (other accounts) is not.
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
    const [similarCategories, otherAccountsActive] = await Promise.all([
      this.similarCategories(accountId, user.currencyCode),
      this.otherAccountsActive(accountId, user.id, q),
    ]);
    return { accountId, similarCategories, otherAccountsActive };
  }

  private async similarCategories(accountId: string, currencyCode: string): Promise<SimilarCategoryPair[]> {
    // Encryption is checked BEFORE any cache read: enabling it does not bump the chat version,
    // so a cached plaintext result must never be served afterwards.
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
      select: { encryptionTier: true },
    });
    if ((account?.encryptionTier ?? 0) >= 1) return [];

    const version = await getChatCacheVersion(this.cache, accountId);
    const key = buildChatCacheKey('hints', accountId, version, currencyCode, '{}');
    const cached = await this.cache.get<SimilarCategoryPair[]>(key);
    if (cached) return cached;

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
    const result = findSimilarCategoryPairs(
      categories,
      groups.map((g) => ({ categoryId: g.categoryId as string, merchant: g.merchant, count: g._count._all })),
    );
    await this.cache.set(key, result, CACHE_TTL_SEC);
    return result;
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
      where: { userId },
      select: { account: { select: { id: true, encryptionTier: true } } },
    });
    const excluded = new Set(q.exclude);
    const ids = memberships
      .map((m) => m.account)
      // Same rule as AllAccountsService: only tier >= 2 is left out of the
      // all-accounts total, so H2 fires exactly when that total would differ.
      .filter((a) => a.id !== accountId && (a.encryptionTier ?? 0) < 2 && !excluded.has(a.id))
      .map((a) => a.id);
    if (ids.length === 0) return false;

    const where = { accountId: { in: ids }, isDeleted: false, date: range };
    const [expense, income] = await Promise.all([
      this.prisma.expense.findFirst({ where: { ...where, isPlanned: false }, select: { id: true } }),
      this.prisma.income.findFirst({ where, select: { id: true } }),
    ]);
    return Boolean(expense || income);
  }
}

function excludeHash(exclude: string[]): string {
  return createHash('sha1').update([...exclude].sort().join(',')).digest('hex').slice(0, 16);
}
