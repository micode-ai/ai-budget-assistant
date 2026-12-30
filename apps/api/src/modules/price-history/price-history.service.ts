import { runRedacted } from '../../common/privacy/privacy-context';
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import OpenAI from 'openai';
import { createOpenAi } from '../../common/utils/openai-client';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { logCacheUsage } from '../ai/utils/log-cache-usage';
import { computeBasket, BasketRow } from './basket-calculator';
import { parseCanonicalNameMap } from './canonical-name-parse.util';
import type {
  PriceHistoryResponse,
  PriceHistoryProduct,
  PriceHistoryPeriod,
  ProductListItem,
  StoreLatestPrice,
  NormalizedUnitPrice,
  ProductSizeVariant,
  BasketCompareItem,
  BasketCompareResponse,
} from '@budget/shared-types';
import { perUnitPrice, type ReceiptCheckHistory } from './receipt-check.util';
import { baseProductName, itemPerUnit } from './unit-price.util';
import { NO_REASONING, resolveCheapModel } from '../ai/services/model-resolver';

type Period = PriceHistoryPeriod;

// Sentinel stored in product_aliases.canonical_name to exclude a product from all tracking.
// No migration needed — reuses the existing non-null canonicalName column.
const IGNORED_SENTINEL = '__ignored__';

/**
 * The per-unit price paid for a line with its own discount: the shelf per-unit
 * price scaled by paid/shelf of the line. Empty for a line without one.
 */
function paidUnitPriceOf(item: {
  unitPrice?: number | string | null;
  quantity?: number | string | null;
  totalPrice?: number | string | null;
  lineDiscount?: number | string | null;
}): { paidUnitPrice?: number } {
  const total = Number(item.totalPrice);
  const off = Number(item.lineDiscount);
  if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(off) || off <= 0) return {};
  const shelf = perUnitPrice(item);
  if (!Number.isFinite(shelf) || shelf <= 0) return {};
  const ratio = Math.max(0, total - Math.min(off, total)) / total;
  return { paidUnitPrice: Math.round(shelf * ratio * 100) / 100 };
}

interface RawItemRow {
  id: string;
  rawName: string;       // original expense_items.canonical_name, before alias resolution
  resolvedName: string;
  date: Date;
  unitPrice: number;
  /**
   * Per-unit price actually paid, when the line had its own discount (ABA-986).
   * Display only: every index, trend and comparison reads `unitPrice`, the shelf
   * price, so a promotion never reads as deflation.
   */
  paidUnitPrice?: number;
  /** Shelf price per kg or litre, when the line's pack size can be read. */
  perUnit?: NormalizedUnitPrice;
  merchant: string;
  currency: string;
  locationLat?: number | null;
  locationLng?: number | null;
}

export interface ProductTrendRow {
  canonicalName: string;             // resolved name
  currency: string;                  // native currency of the latest purchase
  points: { date: string; price: number }[];   // sorted ascending by date
  purchaseDates: Date[];             // sorted ascending
  currentBestPrice: number;          // latest personal unit price (used as the current price for the forecast)
  latestMerchant: string;
}

const AI_BACKFILL_BATCH = 50;

/**
 * Strict schema for one backfill batch: one required string property per
 * 1-based input number ("1".."count"). The key set is known at request time, so
 * the object stays fully specified and `parseCanonicalNameMap` is unchanged.
 */
export function buildCanonicalNamesFormat(count: number) {
  const properties: Record<string, unknown> = {};
  const required: string[] = [];
  for (let i = 1; i <= count; i++) {
    properties[String(i)] = { type: 'string' };
    required.push(String(i));
  }
  return {
    type: 'json_schema' as const,
    json_schema: {
      name: 'canonical_product_names',
      strict: true,
      schema: { type: 'object', additionalProperties: false, required, properties },
    },
  };
}
const AI_BACKFILL_MAX_UNIQUE = 500;

@Injectable()
export class PriceHistoryService {
  private readonly logger = new Logger(PriceHistoryService.name);
  private readonly openai: OpenAI;

  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
  ) {
    this.openai = createOpenAi(process.env.OPENAI_API_KEY, 'chat');
  }

  async getPriceHistory(accountId: string, period: Period = '6m'): Promise<PriceHistoryResponse> {
    const cacheKey = `ph:${accountId}:${period}`;
    const cached = await this.cache.get<PriceHistoryResponse>(cacheKey);
    if (cached) return cached;

    // Cached per account, so built as if nobody were looking.
    const rows = await runRedacted(() => this.fetchRows(accountId));
    const currency = this.resolveMajorityCurrency(rows);
    const filtered = rows.filter((r) => r.currency === currency);
    const { inflationIndex, productCount, products } = this.computeInflationIndex(filtered, period);

    const result: PriceHistoryResponse = { inflationIndex, period, productCount, currency, products };
    await this.cache.set(cacheKey, result, 300);
    return result;
  }

  /**
   * Per-product price series over the account's full history, for the Inflation
   * Shield. Reuses fetchRows (alias resolution + per-unit price already handled).
   */
  async getProductTrends(accountId: string): Promise<ProductTrendRow[]> {
    const rows = await this.fetchRows(accountId);
    const byProduct = new Map<string, typeof rows>();
    for (const r of rows) {
      const arr = byProduct.get(r.resolvedName) ?? [];
      arr.push(r);
      byProduct.set(r.resolvedName, arr);
    }
    const out: ProductTrendRow[] = [];
    for (const [name, items] of byProduct.entries()) {
      const sorted = [...items].sort((a, b) => a.date.getTime() - b.date.getTime());
      const latest = sorted[sorted.length - 1];
      out.push({
        canonicalName: name,
        currency: latest.currency,
        points: sorted.map((i) => ({ date: i.date.toISOString().slice(0, 10), price: i.unitPrice })),
        purchaseDates: sorted.map((i) => i.date),
        currentBestPrice: latest.unitPrice,
        latestMerchant: latest.merchant,
      });
    }
    return out;
  }

  /**
   * Narrowed sibling of getProductTrends for the receipt price check: only the
   * products on one receipt, only that merchant, only inside the lookback
   * window. getProductTrends reads the account's whole item history and must
   * never be called on the scan hot path.
   *
   * `excludeExpenseId` excludes one expense's own items from the returned
   * history. The persisted detector (AnomalyDetectorsService.detectPriceOvercharge)
   * runs AFTER the expense and its items are already committed, so without this
   * exclusion the receipt being checked would count as its own prior purchase —
   * the two passes (scan-time vs. persisted) would then disagree even though
   * they're built on the same deterministic engine. OcrService's scan-time call
   * never passes this: the expense doesn't exist yet at that point.
   */
  async getProductTrendsFor(
    accountId: string,
    canonicalNames: string[],
    merchantNormalized: string,
    since: Date,
    currencyCode: string,
    excludeExpenseId?: string,
  ): Promise<ReceiptCheckHistory[]> {
    if (canonicalNames.length === 0) return [];
    const aliases = await this.getAliasMap(accountId);

    const items: Array<{
      canonicalName: string;
      unitPrice: number;
      quantity: number;
      totalPrice: number;
      expense: { date: Date; merchant: string | null; currencyCode: string };
    }> = await (this.prisma as any).expenseItem.findMany({
      where: {
        expense: { accountId, isDeleted: false, date: { gte: since } },
        canonicalName: { in: canonicalNames },
        isDeleted: false,
        ...(excludeExpenseId ? { expenseId: { not: excludeExpenseId } } : {}),
      },
      select: {
        canonicalName: true,
        unitPrice: true,
        quantity: true,
        totalPrice: true,
        expense: { select: { date: true, merchant: true, currencyCode: true } },
      },
      orderBy: [{ expense: { date: 'asc' } }, { id: 'asc' }],
    });

    // Group by the resolved (alias-applied) canonical name so sibling raw names
    // the user merged into one product on the products screen still combine
    // into a single baseline — but track which raw names fed each group.
    const groupByResolved = new Map<
      string,
      { points: ReceiptCheckHistory['points']; rawNames: Set<string> }
    >();
    for (const item of items) {
      // Merchant is filtered in JS: the stored value is the display name, and the
      // caller compares against its normalized form (same approach as the
      // duplicate-charge detector, which matches payee labels in JS).
      if ((item.expense.merchant ?? '').trim().toLowerCase() !== merchantNormalized) continue;
      // Currency is filtered in JS too, beside the merchant check: this feature
      // never compares or converts prices across currencies, and the receipt
      // being checked has exactly one currency — so a row in any other
      // currency is simply out of scope here, not converted or flagged.
      if (item.expense.currencyCode !== currencyCode) continue;
      const resolved = aliases.get(item.canonicalName) ?? item.canonicalName;
      // Mirrors fetchRows: a product the user has explicitly ignored must not
      // resurface here either.
      if (resolved === IGNORED_SENTINEL) continue;
      const price = perUnitPrice(item);
      // A stored 0 (ExpenseItem.unitPrice defaults to 0) must never enter a
      // median as if it were a real price point.
      if (!Number.isFinite(price) || price <= 0) continue;

      const group = groupByResolved.get(resolved) ?? { points: [], rawNames: new Set<string>() };
      group.points.push({ date: item.expense.date.toISOString().slice(0, 10), price });
      group.rawNames.add(item.canonicalName);
      groupByResolved.set(resolved, group);
    }

    // Emit one entry per RAW name (not the resolved/alias name): the
    // receipt-check engine indexes history by the receipt line's own raw
    // canonicalName, so returning entries keyed by the alias-resolved name
    // makes every aliased/merged product silently un-matchable forever. A
    // resolved group whose raw names include several requested names is
    // emitted once per raw name, each carrying the full combined point set.
    const byRawName = new Map<string, ReceiptCheckHistory>();
    for (const group of groupByResolved.values()) {
      for (const rawName of group.rawNames) {
        byRawName.set(rawName, { canonicalName: rawName, currency: currencyCode, points: [...group.points] });
      }
    }

    return [...byRawName.values()];
  }

  async getBasketComparison(
    accountId: string,
    items: BasketCompareItem[],
    origin?: { lat: number; lng: number },
  ): Promise<BasketCompareResponse> {
    const rows = await this.fetchRows(accountId);
    // Most-recent geo-tagged expense per merchant → store coords
    const storeCoords = new Map<string, { lat: number; lng: number; date: Date }>();
    for (const r of rows) {
      if (r.locationLat == null || r.locationLng == null) continue;
      const cur = storeCoords.get(r.merchant);
      if (!cur || r.date > cur.date) storeCoords.set(r.merchant, { lat: r.locationLat, lng: r.locationLng, date: r.date });
    }
    const coordMap = new Map([...storeCoords].map(([m, c]) => [m, { lat: c.lat, lng: c.lng }]));
    return computeBasket(rows as unknown as BasketRow[], items, new Date(), coordMap, origin);
  }

  async listProducts(accountId: string): Promise<ProductListItem[]> {
    const aliases = await this.getAliasMap(accountId);
    const items: Array<{ canonicalName: string; expense: { date: Date } }> =
      await (this.prisma as any).expenseItem.findMany({
        where: {
          expense: { accountId, isDeleted: false },
          canonicalName: { not: null },
          isDeleted: false,
        },
        select: { canonicalName: true, expense: { select: { date: true } } },
      });

    // Accumulate by rawName first, then group by resolved canonicalName
    const rawMap = new Map<string, { count: number; lastSeen: Date }>();
    for (const item of items) {
      const raw = item.canonicalName as string;
      const existing = rawMap.get(raw) ?? { count: 0, lastSeen: new Date(0) };
      existing.count += 1;
      const expDate = (item as any).expense?.date ?? new Date(0);
      if (expDate > existing.lastSeen) existing.lastSeen = expDate;
      rawMap.set(raw, existing);
    }

    // Group by resolved canonicalName so merged products appear as one row
    const canonicalMap = new Map<
      string,
      { rawNames: string[]; count: number; lastSeen: Date }
    >();
    for (const [rawName, stats] of rawMap.entries()) {
      const resolved = aliases.get(rawName) ?? rawName;
      if (resolved === IGNORED_SENTINEL) continue;
      const existing = canonicalMap.get(resolved) ?? {
        rawNames: [],
        count: 0,
        lastSeen: new Date(0),
      };
      existing.rawNames.push(rawName);
      existing.count += stats.count;
      if (stats.lastSeen > existing.lastSeen) existing.lastSeen = stats.lastSeen;
      canonicalMap.set(resolved, existing);
    }

    return Array.from(canonicalMap.entries())
      .map(([canonicalName, { rawNames, count, lastSeen }]) => ({
        rawName: rawNames[0],
        rawNames,
        canonicalName,
        purchaseCount: count,
        lastSeen: lastSeen.toISOString().slice(0, 10),
      }))
      .sort((a, b) => b.purchaseCount - a.purchaseCount);
  }

  /**
   * Full purchase history for ONE product, with no base/current-window
   * qualification — unlike `getPriceHistory`'s `products[]`, which only
   * includes a product with rows on both sides of the chosen period's
   * midpoint (needed for `priceChangePct`). A product bought once, or bought
   * a few times all before or all after every period's midpoint, can never
   * appear there for ANY period — not even `all`, since one purchase always
   * lands on exactly one side of a split point. This is the data source for
   * the products-screen search → detail flow, where the product is known to
   * exist (it came from `listProducts`) but may not have qualified for the
   * inflation index.
   *
   * `priceChangePct`/`baseAvgPrice`/`currentAvgPrice` are filled best-effort
   * (whole-history split at the midpoint when both halves have data, else a
   * flat 0%/latest-avg) purely to satisfy the shared `PriceHistoryProduct`
   * shape — `ProductDetailSheet` never reads them.
   */
  async getProductDetail(accountId: string, canonicalName: string): Promise<PriceHistoryProduct> {
    const allRows = await this.fetchRows(accountId);
    const matched = allRows.filter((r) => r.resolvedName === canonicalName);
    if (matched.length === 0) throw new NotFoundException('Not found');

    // Never mix currencies in one product's chart/store list — same rule as
    // `getPriceHistory`, but scoped to this product's own rows rather than
    // the account-wide majority.
    const currency = this.resolveMajorityCurrency(matched);
    const items = matched
      .filter((r) => r.currency === currency)
      .sort((a, b) => a.date.getTime() - b.date.getTime());

    const rawName = items[0]?.rawName ?? canonicalName;

    const storeMap = new Map<string, StoreLatestPrice>();
    for (const item of items) {
      storeMap.set(item.merchant, {
        merchantName: item.merchant,
        latestPrice: item.unitPrice,
        latestDate: item.date.toISOString().slice(0, 10),
        ...(item.perUnit ? { perUnit: item.perUnit } : {}),
      });
    }

    const sizeVariants = this.indexSizeVariants(allRows)(canonicalName, currency);

    const midMs = (items[0].date.getTime() + items[items.length - 1].date.getTime()) / 2;
    const mid = new Date(midMs);
    const baseItems = items.filter((i) => i.date < mid);
    const currentItems = items.filter((i) => i.date >= mid);
    const overallAvg = items.reduce((s, i) => s + i.unitPrice, 0) / items.length;
    const baseAvgPrice =
      baseItems.length > 0
        ? baseItems.reduce((s, i) => s + i.unitPrice, 0) / baseItems.length
        : overallAvg;
    const currentAvgPrice =
      currentItems.length > 0
        ? currentItems.reduce((s, i) => s + i.unitPrice, 0) / currentItems.length
        : overallAvg;
    const priceChangePct = baseAvgPrice > 0 ? ((currentAvgPrice - baseAvgPrice) / baseAvgPrice) * 100 : 0;

    return {
      rawName,
      canonicalName,
      priceChangePct: Math.round(priceChangePct * 10) / 10,
      currentAvgPrice: Math.round(currentAvgPrice * 100) / 100,
      baseAvgPrice: Math.round(baseAvgPrice * 100) / 100,
      currency,
      purchaseCount: items.length,
      stores: [...storeMap.values()].sort((a, b) => a.latestPrice - b.latestPrice),
      pricePoints: items.map((i) => ({
        itemId: i.id,
        date: i.date.toISOString().slice(0, 10),
        price: i.unitPrice,
        ...(i.paidUnitPrice !== undefined ? { paidPrice: i.paidUnitPrice } : {}),
        merchant: i.merchant,
        ...(i.perUnit ? { perUnit: i.perUnit } : {}),
      })),
      ...(sizeVariants ? { sizeVariants } : {}),
    };
  }

  async upsertAlias(accountId: string, rawName: string, canonicalName: string): Promise<void> {
    await (this.prisma as any).productAlias.upsert({
      where: { accountId_rawName: { accountId, rawName } },
      create: { accountId, rawName, canonicalName },
      update: { canonicalName },
    });
    await this.invalidatePriceHistoryCache(accountId);
  }

  async deleteAlias(accountId: string, rawName: string): Promise<void> {
    await (this.prisma as any).productAlias.deleteMany({ where: { accountId, rawName } });
    await this.invalidatePriceHistoryCache(accountId);
  }

  async ignoreProduct(accountId: string, rawName: string): Promise<void> {
    await (this.prisma as any).productAlias.upsert({
      where: { accountId_rawName: { accountId, rawName } },
      create: { accountId, rawName, canonicalName: IGNORED_SENTINEL },
      update: { canonicalName: IGNORED_SENTINEL },
    });
    await this.invalidatePriceHistoryCache(accountId);
  }

  async deletePricePoint(accountId: string, itemId: string): Promise<void> {
    // Verify ownership before mutating
    const item = await (this.prisma as any).expenseItem.findFirst({
      where: { id: itemId, expense: { accountId, isDeleted: false }, isDeleted: false },
      select: { id: true },
    });
    if (!item) throw new NotFoundException('Not found');
    // Clear canonicalName so the point is excluded from all price-history queries
    await (this.prisma as any).expenseItem.update({
      where: { id: itemId },
      data: { canonicalName: null },
    });
    await this.invalidatePriceHistoryCache(accountId);
  }

  async mergeProducts(accountId: string, rawNames: string[], canonicalName: string): Promise<void> {
    await this.prisma.$transaction(
      rawNames.map((rawName) =>
        (this.prisma as any).productAlias.upsert({
          where: { accountId_rawName: { accountId, rawName } },
          create: { accountId, rawName, canonicalName },
          update: { canonicalName },
        }),
      ),
    );
    await this.invalidatePriceHistoryCache(accountId);
  }

  async backfillWithAi(accountId: string): Promise<{ updatedCount: number }> {
    if (!process.env.OPENAI_API_KEY) {
      this.logger.warn('OPENAI_API_KEY not set — skipping AI backfill');
      return { updatedCount: 0 };
    }

    // Exclude rawNames that the user has already aliased (rename/merge) — backfill must not
    // overwrite them, because the alias key is the canonical_name value in expense_items;
    // changing that value orphans the alias and silently breaks the merge.
    const userAliasedNames: string[] = (
      await (this.prisma as any).productAlias.findMany({
        where: { accountId },
        select: { rawName: true },
      })
    ).map((a: { rawName: string }) => a.rawName);

    // Fetch items with no or single-word canonical names (not yet aliased by user)
    const items: Array<{ id: string; description: string | null; canonicalName: string | null }> =
      await (this.prisma as any).expenseItem.findMany({
        where: {
          expense: { accountId, isDeleted: false },
          // ExpenseItem.description is a required (non-nullable) String, so
          // `{ not: null }` is a Prisma validation error ("Argument `not` must
          // not be null") — it crashed backfill-ai (ABA-315). Skip empty
          // descriptions (nothing usable to generate a canonical name from).
          description: { not: '' },
          isDeleted: false,
          // The alias guard applies ONLY to the single-word branch, and that is
          // load-bearing. It used to sit at the top level as
          // `NOT: { canonicalName: { in: userAliasedNames } }`, which compiles to
          // SQL `NOT (canonical_name IN (...))` — and for a NULL canonical_name
          // that evaluates to NULL, not TRUE, so three-valued logic silently
          // dropped every row this backfill exists to fix. In production the
          // Family account had 103 aliases and 308 NULL-name items, and the
          // endpoint reported `{ updatedCount: 0 }` with no error at all.
          //
          // A NULL name cannot collide with an alias anyway: an alias key IS a
          // concrete non-empty canonical_name string, so there is nothing to
          // protect on the NULL branch.
          OR: [
            { canonicalName: null },
            {
              AND: [
                // Single-word names have no space — multi-word LLM names are preserved
                { canonicalName: { not: { contains: ' ' } } },
                ...(userAliasedNames.length > 0
                  ? [{ canonicalName: { notIn: userAliasedNames } }]
                  : []),
              ],
            },
          ],
        },
        select: { id: true, description: true, canonicalName: true },
      });

    if (items.length === 0) return { updatedCount: 0 };

    // Deduplicate descriptions to minimise API calls
    const descToIds = new Map<string, string[]>();
    for (const item of items) {
      const desc = item.description?.trim();
      if (!desc) continue;
      const existing = descToIds.get(desc) ?? [];
      existing.push(item.id);
      descToIds.set(desc, existing);
    }

    const uniqueDescs = [...descToIds.keys()].slice(0, AI_BACKFILL_MAX_UNIQUE);
    let updatedCount = 0;
    let skippedCount = 0;

    for (let i = 0; i < uniqueDescs.length; i += AI_BACKFILL_BATCH) {
      const batch = uniqueDescs.slice(i, i + AI_BACKFILL_BATCH);
      let names: Map<number, string>;
      try {
        names = await this.extractCanonicalNames(batch);
      } catch (err) {
        this.logger.warn('AI backfill batch failed', err);
        skippedCount += batch.length;
        continue;
      }

      for (let j = 0; j < batch.length; j++) {
        // 1-based: the prompt numbers the inputs from 1, so a returned key maps
        // back to a known input rather than to a position in a possibly-shifted list.
        const name = names.get(j + 1);
        if (!name) {
          skippedCount += 1;
          continue;
        }
        const ids = descToIds.get(batch[j]) ?? [];
        if (ids.length === 0) continue;
        const result = await (this.prisma as any).expenseItem.updateMany({
          where: { id: { in: ids } },
          data: { canonicalName: name },
        });
        updatedCount += result.count;
      }
    }

    // Misses used to vanish into a bare `continue`, which is how a run could
    // report success having filled a fraction of what it selected. One summary
    // line, not one per item — a 500-description run would drown the log.
    if (skippedCount > 0) {
      this.logger.warn(
        `AI backfill: ${skippedCount} of ${uniqueDescs.length} descriptions got no canonical name (updated ${updatedCount} items)`,
      );
    }

    return { updatedCount };
  }

  /**
   * Read-only purchase rows for the leaflet basket (Gazetka match): alias-resolved
   * name, date, per-unit price and currency of every tracked line item, ignored
   * products excluded. Same rows the price-history screens use.
   */
  async getBasketRows(
    accountId: string,
  ): Promise<{ resolvedName: string; date: Date; unitPrice: number; currency: string }[]> {
    return this.fetchRows(accountId);
  }

  // ── private helpers ──────────────────────────────────────────────────────

  private async invalidatePriceHistoryCache(accountId: string): Promise<void> {
    await this.cache.delByPrefix(`ph:${accountId}:`);
  }

  private async fetchRows(accountId: string): Promise<RawItemRow[]> {
    const aliases = await this.getAliasMap(accountId);
    const items: Array<{
      id: string;
      canonicalName: string;
      description?: string | null;
      unitPrice: number;
      quantity: number;
      totalPrice: number;
      lineDiscount?: number | string | null;
      expense: {
        date: Date;
        merchant: string | null;
        currencyCode: string;
        locationLat?: number | string | null;
        locationLng?: number | string | null;
      };
    }> = await (this.prisma as any).expenseItem.findMany({
      where: {
        expense: { accountId, isDeleted: false },
        canonicalName: { not: null },
        isDeleted: false,
      },
      select: {
        id: true,
        canonicalName: true,
        description: true,
        unitPrice: true,
        quantity: true,
        totalPrice: true,
        lineDiscount: true,
        expense: {
          select: { date: true, merchant: true, currencyCode: true, locationLat: true, locationLng: true },
        },
      },
      orderBy: [{ expense: { date: 'asc' } }, { id: 'asc' }],
    });

    return items
      .filter((item) => (aliases.get(item.canonicalName) ?? '') !== IGNORED_SENTINEL)
      .map((item) => ({
        id: item.id,
        rawName: item.canonicalName,
        resolvedName: aliases.get(item.canonicalName) ?? item.canonicalName,
        date: item.expense.date,
        // When quantity > 1 (e.g. "JOGURT 2SZT 6.98"), derive per-unit price from totalPrice.
        // When quantity <= 1 (single unit or weight-based), unitPrice is already correct —
        // and falls back to totalPrice when unitPrice is missing/non-positive (perUnitPrice;
        // previously a stored 0 unitPrice produced a literal 0 point here).
        unitPrice: perUnitPrice(item),
        ...paidUnitPriceOf(item),
        perUnit: itemPerUnit(item),
        merchant: item.expense.merchant ?? 'Unknown',
        currency: item.expense.currencyCode ?? 'PLN',
        // Decimal? columns → Number(...); null/undefined stay null
        locationLat: item.expense.locationLat != null ? Number(item.expense.locationLat) : null,
        locationLng: item.expense.locationLng != null ? Number(item.expense.locationLng) : null,
      }));
  }

  private async getAliasMap(accountId: string): Promise<Map<string, string>> {
    const aliases: Array<{ rawName: string; canonicalName: string }> =
      await (this.prisma as any).productAlias.findMany({
        where: { accountId },
        select: { rawName: true, canonicalName: true },
      });
    return new Map(aliases.map((a) => [a.rawName, a.canonicalName]));
  }

  /**
   * Groups the latest purchase of every sized product by its name without the
   * size. Pack sizes are separate products (canonicalName keeps the size), so
   * this is what puts the 500 g and the 1 kg pack side by side. Rows must be
   * sorted by date ascending, as fetchRows returns them.
   */
  private indexSizeVariants(
    rows: RawItemRow[],
  ): (name: string, currency: string) => ProductSizeVariant[] | undefined {
    const byBase = new Map<string, Map<string, ProductSizeVariant>>();
    const key = (name: string, currency: string) => `${currency}|${baseProductName(name)}`;
    for (const row of [...rows].sort((a, b) => a.date.getTime() - b.date.getTime())) {
      if (!row.perUnit) continue;
      const k = key(row.resolvedName, row.currency);
      const group = byBase.get(k) ?? new Map<string, ProductSizeVariant>();
      group.set(row.resolvedName, {
        canonicalName: row.resolvedName,
        merchantName: row.merchant,
        latestPrice: row.unitPrice,
        latestDate: row.date.toISOString().slice(0, 10),
        perUnit: row.perUnit,
      });
      byBase.set(k, group);
    }
    return (name, currency) => {
      const group = byBase.get(key(name, currency));
      const own = group?.get(name);
      if (!group || !own) return undefined;
      // Per-kg and per-litre prices are not comparable with each other.
      const variants = [...group.values()].filter((v) => v.perUnit.unit === own.perUnit.unit);
      if (variants.length < 2) return undefined;
      return variants.sort((a, b) => a.perUnit.price - b.perUnit.price);
    };
  }

  private resolveMajorityCurrency(rows: Pick<RawItemRow, 'currency'>[]): string {
    const counts = new Map<string, number>();
    for (const r of rows) counts.set(r.currency, (counts.get(r.currency) ?? 0) + 1);
    if (counts.size === 0) return 'PLN';
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
  }

  /**
   * Returns the last day of the calendar month that is `monthsBack` months before `now`.
   * e.g. now=2026-07-02, monthsBack=6 → 2026-01-31 (last day of January)
   * This is the split boundary: base = [2N months back .. N months back], current = [N months back .. now].
   */
  private lastDayOfMonthNBack(now: Date, monthsBack: number): Date {
    const d = new Date(now);
    d.setDate(1); // First of current month
    d.setMonth(d.getMonth() - monthsBack + 1); // First of the month (monthsBack-1) before
    d.setDate(0); // Last day of the target month
    return d;
  }

  private computeInflationIndex(
    rows: RawItemRow[],
    period: Period,
    now: Date = new Date(),
  ): { inflationIndex: number | null; productCount: number; products: PriceHistoryProduct[] } {
    // Period semantics: the chip label = the TOTAL window of data examined.
    // Split point = midpoint of that window.
    //   3m  → base=[3 months ago .. 1.5m ago], current=[1.5m ago .. now]
    //   6m  → base=[6 months ago .. 3m ago],   current=[3m ago .. now]
    //   12m → base=[12 months ago .. 6m ago],  current=[6m ago .. now]
    //   all → base=[earliest date .. midpoint], current=[midpoint .. now]
    let baseStart: Date;
    let periodStart: Date;

    if (period === 'all') {
      const allDates = rows.map((r) => r.date);
      if (allDates.length === 0) {
        return { inflationIndex: null, productCount: 0, products: [] };
      }
      const minDate = new Date(Math.min(...allDates.map((d) => d.getTime())));
      const midMs = (minDate.getTime() + now.getTime()) / 2;
      periodStart = new Date(midMs);
      baseStart = minDate;
    } else {
      const months = { '3m': 3, '6m': 6, '12m': 12 }[period];
      // Math.round: 3m→2, 6m→3, 12m→6 (nearest whole month for the midpoint)
      const halfMonths = Math.round(months / 2);
      // periodStart = last day of the (N/2)th month before now
      // e.g. now=2026-07-02, 6m → 2026-04-30 (3 months back)
      periodStart = this.lastDayOfMonthNBack(now, halfMonths);
      // baseStart = last day of the Nth month before now
      // e.g. now=2026-07-02, 6m → 2026-01-31 (6 months back)
      baseStart = this.lastDayOfMonthNBack(now, months);
    }

    // Group by resolved name; track first rawName per group for alias writes
    const byProduct = new Map<string, RawItemRow[]>();
    const rawNameByProduct = new Map<string, string>();
    for (const row of rows) {
      const existing = byProduct.get(row.resolvedName) ?? [];
      existing.push(row);
      byProduct.set(row.resolvedName, existing);
      if (!rawNameByProduct.has(row.resolvedName)) {
        rawNameByProduct.set(row.resolvedName, row.rawName);
      }
    }

    const sizeVariantsOf = this.indexSizeVariants(rows);
    const products: PriceHistoryProduct[] = [];
    let weightedSum = 0;
    let totalWeight = 0;

    for (const [name, items] of byProduct.entries()) {
      const baseItems = items.filter((i) => i.date >= baseStart && i.date < periodStart);
      const currentItems = items.filter((i) => i.date >= periodStart && i.date <= now);

      if (baseItems.length === 0 || currentItems.length === 0) continue;

      const baseAvg = baseItems.reduce((s, i) => s + i.unitPrice, 0) / baseItems.length;
      const currentAvg = currentItems.reduce((s, i) => s + i.unitPrice, 0) / currentItems.length;
      const priceChangePct = ((currentAvg - baseAvg) / baseAvg) * 100;
      const weight = baseAvg * baseItems.length;

      weightedSum += weight * priceChangePct;
      totalWeight += weight;

      // Store comparison: latest price per merchant (sorted by date ascending)
      const storeMap = new Map<string, StoreLatestPrice>();
      for (const item of [...baseItems, ...currentItems].sort(
        (a, b) => a.date.getTime() - b.date.getTime(),
      )) {
        storeMap.set(item.merchant, {
          merchantName: item.merchant,
          latestPrice: item.unitPrice,
          latestDate: item.date.toISOString().slice(0, 10),
          ...(item.perUnit ? { perUnit: item.perUnit } : {}),
        });
      }

      const sizeVariants = sizeVariantsOf(name, items[0].currency);

      products.push({
        rawName: rawNameByProduct.get(name) ?? name,
        canonicalName: name,
        priceChangePct: Math.round(priceChangePct * 10) / 10,
        currentAvgPrice: Math.round(currentAvg * 100) / 100,
        baseAvgPrice: Math.round(baseAvg * 100) / 100,
        currency: items[0].currency,
        purchaseCount: items.length,
        stores: [...storeMap.values()].sort((a, b) => a.latestPrice - b.latestPrice),
        pricePoints: items
          .sort((a, b) => a.date.getTime() - b.date.getTime())
          .map((i) => ({
            itemId: i.id,
            date: i.date.toISOString().slice(0, 10),
            price: i.unitPrice,
            ...(i.paidUnitPrice !== undefined ? { paidPrice: i.paidUnitPrice } : {}),
            merchant: i.merchant,
            ...(i.perUnit ? { perUnit: i.perUnit } : {}),
          })),
        ...(sizeVariants ? { sizeVariants } : {}),
      });
    }

    products.sort((a, b) => Math.abs(b.priceChangePct) - Math.abs(a.priceChangePct));
    const productCount = products.length;
    const inflationIndex =
      productCount >= 3 && totalWeight > 0
        ? Math.round((weightedSum / totalWeight) * 10) / 10
        : null;

    return { inflationIndex, productCount, products };
  }

  /**
   * Maps 1-based input position → canonical name. Entries the model omitted are
   * simply absent; see `parseCanonicalNameMap` for why this is keyed rather than
   * positional.
   */
  private async extractCanonicalNames(descriptions: string[]): Promise<Map<number, string>> {
    const numbered = descriptions.map((d, i) => `${i + 1}. ${d}`).join('\n');

    const response = await this.openai.chat.completions.create({
      model: resolveCheapModel(),
      ...NO_REASONING,
      temperature: 0,
      // JSON keys, braces and quotes cost tokens the old line format did not, and
      // Polish names with diacritics tokenize far above the previous 20/name
      // budget ("Kiełbasa Filet z Kurczaka" alone is well into double digits).
      // A truncated reply is indistinguishable from a model that skipped entries,
      // so budget generously — this is the cheap model, the headroom is nearly free.
      max_completion_tokens: descriptions.length * 45 + 250,
      response_format: buildCanonicalNamesFormat(descriptions.length),
      messages: [
        {
          role: 'system',
          content: `You extract clean canonical product names from grocery receipt OCR text.
Map each input number to its canonical name, e.g. 1 → "Mleko Łaciate 3,2% 1L", 2 → "Heinz Ketchup 500g".
These names must match the ones receipt scanning writes, which keep the size so different pack sizes stay separate products:
- KEEP: brand, product type, flavour/variant (Truskawkowy, Naturalny), weight/volume of a single unit (500g, 1L, 250ml), fat/alcohol percentage (3,2%, 4,7%)
- STRIP: pack-quantity multipliers (6SZT, ×6, 4×; from "4×130G" keep the unit "130g"), unit prices (3,49), store codes, PLU numbers
- Examples: "MLEKO 3,2% ŁACIATE 1L 6SZT" → "Mleko Łaciate 3,2% 1L"; "SERK DANIO TRUSKAWKOWY 4×130G" → "Danio Truskawkowy 130g"; "JOGURT ACTIVIA BRZOSKWINIA 150G" → "Activia Brzoskwinia 150g"
- Use Title Case
- Include EVERY input number as a key, using the exact number given
- Unknown/unclear → best guess product type`,
        },
        {
          role: 'user',
          content: numbered,
        },
      ],
    });

    logCacheUsage(this.logger, 'price-history-canonical', response.usage);
    const content = response.choices[0]?.message?.content ?? '';
    return parseCanonicalNameMap(content, descriptions.length);
  }
}
