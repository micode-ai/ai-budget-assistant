"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var PriceHistoryService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.PriceHistoryService = void 0;
exports.buildCanonicalNamesFormat = buildCanonicalNamesFormat;
const common_1 = require("@nestjs/common");
const openai_1 = require("openai");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const log_cache_usage_1 = require("../ai/utils/log-cache-usage");
const basket_calculator_1 = require("./basket-calculator");
const canonical_name_parse_util_1 = require("./canonical-name-parse.util");
const receipt_check_util_1 = require("./receipt-check.util");
const model_resolver_1 = require("../ai/services/model-resolver");
const IGNORED_SENTINEL = '__ignored__';
const AI_BACKFILL_BATCH = 50;
function buildCanonicalNamesFormat(count) {
    const properties = {};
    const required = [];
    for (let i = 1; i <= count; i++) {
        properties[String(i)] = { type: 'string' };
        required.push(String(i));
    }
    return {
        type: 'json_schema',
        json_schema: {
            name: 'canonical_product_names',
            strict: true,
            schema: { type: 'object', additionalProperties: false, required, properties },
        },
    };
}
const AI_BACKFILL_MAX_UNIQUE = 500;
let PriceHistoryService = PriceHistoryService_1 = class PriceHistoryService {
    constructor(prisma, cache) {
        this.prisma = prisma;
        this.cache = cache;
        this.logger = new common_1.Logger(PriceHistoryService_1.name);
        this.openai = new openai_1.default({ apiKey: process.env.OPENAI_API_KEY });
    }
    async getPriceHistory(accountId, period = '6m') {
        const cacheKey = `ph:${accountId}:${period}`;
        const cached = await this.cache.get(cacheKey);
        if (cached)
            return cached;
        const rows = await this.fetchRows(accountId);
        const currency = this.resolveMajorityCurrency(rows);
        const filtered = rows.filter((r) => r.currency === currency);
        const { inflationIndex, productCount, products } = this.computeInflationIndex(filtered, period);
        const result = { inflationIndex, period, productCount, currency, products };
        await this.cache.set(cacheKey, result, 300);
        return result;
    }
    async getProductTrends(accountId) {
        const rows = await this.fetchRows(accountId);
        const byProduct = new Map();
        for (const r of rows) {
            const arr = byProduct.get(r.resolvedName) ?? [];
            arr.push(r);
            byProduct.set(r.resolvedName, arr);
        }
        const out = [];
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
    async getProductTrendsFor(accountId, canonicalNames, merchantNormalized, since, currencyCode, excludeExpenseId) {
        if (canonicalNames.length === 0)
            return [];
        const aliases = await this.getAliasMap(accountId);
        const items = await this.prisma.expenseItem.findMany({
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
        const groupByResolved = new Map();
        for (const item of items) {
            if ((item.expense.merchant ?? '').trim().toLowerCase() !== merchantNormalized)
                continue;
            if (item.expense.currencyCode !== currencyCode)
                continue;
            const resolved = aliases.get(item.canonicalName) ?? item.canonicalName;
            if (resolved === IGNORED_SENTINEL)
                continue;
            const price = (0, receipt_check_util_1.perUnitPrice)(item);
            if (!Number.isFinite(price) || price <= 0)
                continue;
            const group = groupByResolved.get(resolved) ?? { points: [], rawNames: new Set() };
            group.points.push({ date: item.expense.date.toISOString().slice(0, 10), price });
            group.rawNames.add(item.canonicalName);
            groupByResolved.set(resolved, group);
        }
        const byRawName = new Map();
        for (const group of groupByResolved.values()) {
            for (const rawName of group.rawNames) {
                byRawName.set(rawName, { canonicalName: rawName, currency: currencyCode, points: [...group.points] });
            }
        }
        return [...byRawName.values()];
    }
    async getBasketComparison(accountId, items, origin) {
        const rows = await this.fetchRows(accountId);
        const storeCoords = new Map();
        for (const r of rows) {
            if (r.locationLat == null || r.locationLng == null)
                continue;
            const cur = storeCoords.get(r.merchant);
            if (!cur || r.date > cur.date)
                storeCoords.set(r.merchant, { lat: r.locationLat, lng: r.locationLng, date: r.date });
        }
        const coordMap = new Map([...storeCoords].map(([m, c]) => [m, { lat: c.lat, lng: c.lng }]));
        return (0, basket_calculator_1.computeBasket)(rows, items, new Date(), coordMap, origin);
    }
    async listProducts(accountId) {
        const aliases = await this.getAliasMap(accountId);
        const items = await this.prisma.expenseItem.findMany({
            where: {
                expense: { accountId, isDeleted: false },
                canonicalName: { not: null },
                isDeleted: false,
            },
            select: { canonicalName: true, expense: { select: { date: true } } },
        });
        const rawMap = new Map();
        for (const item of items) {
            const raw = item.canonicalName;
            const existing = rawMap.get(raw) ?? { count: 0, lastSeen: new Date(0) };
            existing.count += 1;
            const expDate = item.expense?.date ?? new Date(0);
            if (expDate > existing.lastSeen)
                existing.lastSeen = expDate;
            rawMap.set(raw, existing);
        }
        const canonicalMap = new Map();
        for (const [rawName, stats] of rawMap.entries()) {
            const resolved = aliases.get(rawName) ?? rawName;
            if (resolved === IGNORED_SENTINEL)
                continue;
            const existing = canonicalMap.get(resolved) ?? {
                rawNames: [],
                count: 0,
                lastSeen: new Date(0),
            };
            existing.rawNames.push(rawName);
            existing.count += stats.count;
            if (stats.lastSeen > existing.lastSeen)
                existing.lastSeen = stats.lastSeen;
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
    async getProductDetail(accountId, canonicalName) {
        const allRows = await this.fetchRows(accountId);
        const matched = allRows.filter((r) => r.resolvedName === canonicalName);
        if (matched.length === 0)
            throw new Error('Not found');
        const currency = this.resolveMajorityCurrency(matched);
        const items = matched
            .filter((r) => r.currency === currency)
            .sort((a, b) => a.date.getTime() - b.date.getTime());
        const rawName = items[0]?.rawName ?? canonicalName;
        const storeMap = new Map();
        for (const item of items) {
            storeMap.set(item.merchant, {
                merchantName: item.merchant,
                latestPrice: item.unitPrice,
                latestDate: item.date.toISOString().slice(0, 10),
            });
        }
        const midMs = (items[0].date.getTime() + items[items.length - 1].date.getTime()) / 2;
        const mid = new Date(midMs);
        const baseItems = items.filter((i) => i.date < mid);
        const currentItems = items.filter((i) => i.date >= mid);
        const overallAvg = items.reduce((s, i) => s + i.unitPrice, 0) / items.length;
        const baseAvgPrice = baseItems.length > 0
            ? baseItems.reduce((s, i) => s + i.unitPrice, 0) / baseItems.length
            : overallAvg;
        const currentAvgPrice = currentItems.length > 0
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
                merchant: i.merchant,
            })),
        };
    }
    async upsertAlias(accountId, rawName, canonicalName) {
        await this.prisma.productAlias.upsert({
            where: { accountId_rawName: { accountId, rawName } },
            create: { accountId, rawName, canonicalName },
            update: { canonicalName },
        });
        await this.invalidatePriceHistoryCache(accountId);
    }
    async deleteAlias(accountId, rawName) {
        await this.prisma.productAlias.deleteMany({ where: { accountId, rawName } });
        await this.invalidatePriceHistoryCache(accountId);
    }
    async ignoreProduct(accountId, rawName) {
        await this.prisma.productAlias.upsert({
            where: { accountId_rawName: { accountId, rawName } },
            create: { accountId, rawName, canonicalName: IGNORED_SENTINEL },
            update: { canonicalName: IGNORED_SENTINEL },
        });
        await this.invalidatePriceHistoryCache(accountId);
    }
    async deletePricePoint(accountId, itemId) {
        const item = await this.prisma.expenseItem.findFirst({
            where: { id: itemId, expense: { accountId, isDeleted: false }, isDeleted: false },
            select: { id: true },
        });
        if (!item)
            throw new Error('Not found');
        await this.prisma.expenseItem.update({
            where: { id: itemId },
            data: { canonicalName: null },
        });
        await this.invalidatePriceHistoryCache(accountId);
    }
    async mergeProducts(accountId, rawNames, canonicalName) {
        await this.prisma.$transaction(rawNames.map((rawName) => this.prisma.productAlias.upsert({
            where: { accountId_rawName: { accountId, rawName } },
            create: { accountId, rawName, canonicalName },
            update: { canonicalName },
        })));
        await this.invalidatePriceHistoryCache(accountId);
    }
    async backfillWithAi(accountId) {
        if (!process.env.OPENAI_API_KEY) {
            this.logger.warn('OPENAI_API_KEY not set — skipping AI backfill');
            return { updatedCount: 0 };
        }
        const userAliasedNames = (await this.prisma.productAlias.findMany({
            where: { accountId },
            select: { rawName: true },
        })).map((a) => a.rawName);
        const items = await this.prisma.expenseItem.findMany({
            where: {
                expense: { accountId, isDeleted: false },
                description: { not: '' },
                isDeleted: false,
                OR: [
                    { canonicalName: null },
                    {
                        AND: [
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
        if (items.length === 0)
            return { updatedCount: 0 };
        const descToIds = new Map();
        for (const item of items) {
            const desc = item.description?.trim();
            if (!desc)
                continue;
            const existing = descToIds.get(desc) ?? [];
            existing.push(item.id);
            descToIds.set(desc, existing);
        }
        const uniqueDescs = [...descToIds.keys()].slice(0, AI_BACKFILL_MAX_UNIQUE);
        let updatedCount = 0;
        let skippedCount = 0;
        for (let i = 0; i < uniqueDescs.length; i += AI_BACKFILL_BATCH) {
            const batch = uniqueDescs.slice(i, i + AI_BACKFILL_BATCH);
            let names;
            try {
                names = await this.extractCanonicalNames(batch);
            }
            catch (err) {
                this.logger.warn('AI backfill batch failed', err);
                skippedCount += batch.length;
                continue;
            }
            for (let j = 0; j < batch.length; j++) {
                const name = names.get(j + 1);
                if (!name) {
                    skippedCount += 1;
                    continue;
                }
                const ids = descToIds.get(batch[j]) ?? [];
                if (ids.length === 0)
                    continue;
                const result = await this.prisma.expenseItem.updateMany({
                    where: { id: { in: ids } },
                    data: { canonicalName: name },
                });
                updatedCount += result.count;
            }
        }
        if (skippedCount > 0) {
            this.logger.warn(`AI backfill: ${skippedCount} of ${uniqueDescs.length} descriptions got no canonical name (updated ${updatedCount} items)`);
        }
        return { updatedCount };
    }
    async getBasketRows(accountId) {
        return this.fetchRows(accountId);
    }
    async invalidatePriceHistoryCache(accountId) {
        await this.cache.delByPrefix(`ph:${accountId}:`);
    }
    async fetchRows(accountId) {
        const aliases = await this.getAliasMap(accountId);
        const items = await this.prisma.expenseItem.findMany({
            where: {
                expense: { accountId, isDeleted: false },
                canonicalName: { not: null },
                isDeleted: false,
            },
            select: {
                id: true,
                canonicalName: true,
                unitPrice: true,
                quantity: true,
                totalPrice: true,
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
            unitPrice: (0, receipt_check_util_1.perUnitPrice)(item),
            merchant: item.expense.merchant ?? 'Unknown',
            currency: item.expense.currencyCode ?? 'PLN',
            locationLat: item.expense.locationLat != null ? Number(item.expense.locationLat) : null,
            locationLng: item.expense.locationLng != null ? Number(item.expense.locationLng) : null,
        }));
    }
    async getAliasMap(accountId) {
        const aliases = await this.prisma.productAlias.findMany({
            where: { accountId },
            select: { rawName: true, canonicalName: true },
        });
        return new Map(aliases.map((a) => [a.rawName, a.canonicalName]));
    }
    resolveMajorityCurrency(rows) {
        const counts = new Map();
        for (const r of rows)
            counts.set(r.currency, (counts.get(r.currency) ?? 0) + 1);
        if (counts.size === 0)
            return 'PLN';
        return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
    }
    lastDayOfMonthNBack(now, monthsBack) {
        const d = new Date(now);
        d.setDate(1);
        d.setMonth(d.getMonth() - monthsBack + 1);
        d.setDate(0);
        return d;
    }
    computeInflationIndex(rows, period, now = new Date()) {
        let baseStart;
        let periodStart;
        if (period === 'all') {
            const allDates = rows.map((r) => r.date);
            if (allDates.length === 0) {
                return { inflationIndex: null, productCount: 0, products: [] };
            }
            const minDate = new Date(Math.min(...allDates.map((d) => d.getTime())));
            const midMs = (minDate.getTime() + now.getTime()) / 2;
            periodStart = new Date(midMs);
            baseStart = minDate;
        }
        else {
            const months = { '3m': 3, '6m': 6, '12m': 12 }[period];
            const halfMonths = Math.round(months / 2);
            periodStart = this.lastDayOfMonthNBack(now, halfMonths);
            baseStart = this.lastDayOfMonthNBack(now, months);
        }
        const byProduct = new Map();
        const rawNameByProduct = new Map();
        for (const row of rows) {
            const existing = byProduct.get(row.resolvedName) ?? [];
            existing.push(row);
            byProduct.set(row.resolvedName, existing);
            if (!rawNameByProduct.has(row.resolvedName)) {
                rawNameByProduct.set(row.resolvedName, row.rawName);
            }
        }
        const products = [];
        let weightedSum = 0;
        let totalWeight = 0;
        for (const [name, items] of byProduct.entries()) {
            const baseItems = items.filter((i) => i.date >= baseStart && i.date < periodStart);
            const currentItems = items.filter((i) => i.date >= periodStart && i.date <= now);
            if (baseItems.length === 0 || currentItems.length === 0)
                continue;
            const baseAvg = baseItems.reduce((s, i) => s + i.unitPrice, 0) / baseItems.length;
            const currentAvg = currentItems.reduce((s, i) => s + i.unitPrice, 0) / currentItems.length;
            const priceChangePct = ((currentAvg - baseAvg) / baseAvg) * 100;
            const weight = baseAvg * baseItems.length;
            weightedSum += weight * priceChangePct;
            totalWeight += weight;
            const storeMap = new Map();
            for (const item of [...baseItems, ...currentItems].sort((a, b) => a.date.getTime() - b.date.getTime())) {
                storeMap.set(item.merchant, {
                    merchantName: item.merchant,
                    latestPrice: item.unitPrice,
                    latestDate: item.date.toISOString().slice(0, 10),
                });
            }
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
                    merchant: i.merchant,
                })),
            });
        }
        products.sort((a, b) => Math.abs(b.priceChangePct) - Math.abs(a.priceChangePct));
        const productCount = products.length;
        const inflationIndex = productCount >= 3 && totalWeight > 0
            ? Math.round((weightedSum / totalWeight) * 10) / 10
            : null;
        return { inflationIndex, productCount, products };
    }
    async extractCanonicalNames(descriptions) {
        const numbered = descriptions.map((d, i) => `${i + 1}. ${d}`).join('\n');
        const response = await this.openai.chat.completions.create({
            model: (0, model_resolver_1.resolveCheapModel)(),
            temperature: 0,
            max_tokens: descriptions.length * 45 + 250,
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
        (0, log_cache_usage_1.logCacheUsage)(this.logger, 'price-history-canonical', response.usage);
        const content = response.choices[0]?.message?.content ?? '';
        return (0, canonical_name_parse_util_1.parseCanonicalNameMap)(content, descriptions.length);
    }
};
exports.PriceHistoryService = PriceHistoryService;
exports.PriceHistoryService = PriceHistoryService = PriceHistoryService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService])
], PriceHistoryService);
//# sourceMappingURL=price-history.service.js.map