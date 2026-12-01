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
var CommunityPriceService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.CommunityPriceService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const crypto_1 = require("crypto");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const geocoding_service_1 = require("../ai/services/geocoding.service");
const community_price_util_1 = require("./community-price.util");
const community_price_calculator_1 = require("./community-price-calculator");
const community_price_correlation_1 = require("./community-price-correlation");
const scan_attestation_util_1 = require("./scan-attestation.util");
const community_store_pin_1 = require("./community-store-pin");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const READ_CACHE_TTL_SEC = 300;
const MIN_ACCOUNT_AGE_DAYS = community_price_util_1.COMMUNITY_MIN_ACCOUNT_AGE_DAYS;
const MIN_CONTRIBUTOR_EXPENSES = community_price_util_1.COMMUNITY_MIN_CONTRIBUTOR_EXPENSES;
const TRUSTED_TENURE_DAYS = community_price_util_1.COMMUNITY_TRUSTED_TENURE_DAYS;
const MAX_LABEL_LEN = 64;
const MAX_RECEIPT_AGE_DAYS = 14;
const MAX_RECEIPT_FUTURE_DAYS = 1;
const RATE_LIMIT_DAILY = 6;
const RATE_LIMIT_WEEKLY = 20;
const DAY_MS = 86_400_000;
const MIN_PERSISTENCE_WEEKS = 2;
const PERSISTENCE_LOOKBACK_WEEKS = 8;
const BASELINE_PERIOD_WEEKS = 4;
const BASELINE_MAX_ROWS = 20_000;
const BASELINE_READS_PER_HOUR = 30;
const BASELINE_MAX_PRODUCTS = 100;
const MAX_QUERY_LEN = 64;
const IGNORED_SENTINEL = '__ignored__';
let CommunityPriceService = CommunityPriceService_1 = class CommunityPriceService {
    constructor(prisma, config, geocoding, cache) {
        this.prisma = prisma;
        this.config = config;
        this.geocoding = geocoding;
        this.cache = cache;
        this.logger = new common_1.Logger(CommunityPriceService_1.name);
    }
    onModuleInit() {
        const rawSalt = this.config.get('COMMUNITY_PRICE_SALT');
        if (rawSalt && !(0, scan_attestation_util_1.usableCommunitySalt)(rawSalt)) {
            this.logger.warn(`COMMUNITY_PRICE_SALT is shorter than ${scan_attestation_util_1.MIN_SALT_LENGTH} characters: scan attestation and community contributions are DISABLED until it is replaced.`);
        }
        if (this.readFlagOn() && !this.correlationEnabled()) {
            this.logger.warn('COMMUNITY_PRICE_READ_ENABLED=true but COMMUNITY_CORRELATION_ENABLED is not: community reads are REFUSED (returning "not enough data") until correlation clustering is enabled.');
        }
    }
    salt() {
        return (0, scan_attestation_util_1.usableCommunitySalt)(this.config.get('COMMUNITY_PRICE_SALT'));
    }
    getK() {
        const raw = parseInt(this.config.get('COMMUNITY_PRICE_K') ?? '', 10);
        return Number.isFinite(raw) && raw >= 2 ? raw : community_price_calculator_1.DEFAULT_K_ANONYMITY;
    }
    intEnv(key, fallback) {
        const raw = parseInt(this.config.get(key) ?? '', 10);
        return Number.isFinite(raw) && raw >= 0 ? raw : fallback;
    }
    readEnabled() {
        return this.readFlagOn() && this.correlationEnabled();
    }
    readFlagOn() {
        return this.config.get('COMMUNITY_PRICE_READ_ENABLED') === 'true';
    }
    correlationEnabled() {
        return this.config.get('COMMUNITY_CORRELATION_ENABLED') === 'true';
    }
    aggOptions(displayFromWeek, clusterMap) {
        return {
            k: this.getK(),
            minTrusted: this.intEnv('COMMUNITY_MIN_TRUSTED', community_price_calculator_1.DEFAULT_MIN_TRUSTED),
            minWeeks: this.intEnv('COMMUNITY_MIN_PERSISTENCE_WEEKS', MIN_PERSISTENCE_WEEKS),
            displayFromWeek,
            clusterMap,
            cheapestMaxDropPct: this.intEnv('COMMUNITY_CHEAPEST_MAX_DROP_PCT', community_price_calculator_1.DEFAULT_CHEAPEST_MAX_DROP_PCT),
        };
    }
    windows(weeks) {
        const displayCutoff = (0, community_price_util_1.mondayOfWeek)(new Date());
        displayCutoff.setDate(displayCutoff.getDate() - (weeks - 1) * 7);
        const ceiling = (0, community_price_util_1.mondayOfWeek)(new Date());
        ceiling.setDate(ceiling.getDate() + 7);
        const lookbackWeeks = Math.max(this.intEnv('COMMUNITY_PERSISTENCE_LOOKBACK_WEEKS', PERSISTENCE_LOOKBACK_WEEKS), weeks);
        const lookbackCutoff = (0, community_price_util_1.mondayOfWeek)(new Date());
        lookbackCutoff.setDate(lookbackCutoff.getDate() - (lookbackWeeks - 1) * 7);
        return { displayFromWeek: displayCutoff.toISOString().slice(0, 10), ceiling, lookbackCutoff };
    }
    async buildClusterMap(contributorKeys, lookbackCutoff, ceiling) {
        if (!this.correlationEnabled() || contributorKeys.length === 0)
            return null;
        const rows = await this.prisma.communityPriceObservation.findMany({
            where: {
                attested: true,
                contributorKey: { in: contributorKeys },
                weekStart: { gte: lookbackCutoff, lt: ceiling },
            },
            select: {
                contributorKey: true,
                canonicalName: true,
                merchantNormalized: true,
                region: true,
                weekStart: true,
            },
        });
        const footprints = new Map();
        for (const r of rows) {
            const cell = `${r.canonicalName}|${r.merchantNormalized}|${r.region}|${r.weekStart.toISOString().slice(0, 10)}`;
            let set = footprints.get(r.contributorKey);
            if (!set) {
                set = new Set();
                footprints.set(r.contributorKey, set);
            }
            set.add(cell);
        }
        return (0, community_price_correlation_1.clusterContributors)(footprints, {
            minFootprint: this.intEnv('COMMUNITY_CORRELATION_MIN_FOOTPRINT', community_price_correlation_1.DEFAULT_CORRELATION.minFootprint),
            jaccard: this.intEnv('COMMUNITY_CORRELATION_JACCARD_PCT', Math.round(community_price_correlation_1.DEFAULT_CORRELATION.jaccard * 100)) / 100,
        });
    }
    async getCommunityPrices(product, region, period) {
        const normalizedProduct = product.trim();
        const weeks = period === '4w' ? 4 : 1;
        const { displayFromWeek, ceiling, lookbackCutoff } = this.windows(weeks);
        const empty = {
            product: normalizedProduct,
            region: region ?? null,
            currency: '',
            period,
            weekLabel: displayFromWeek,
            stores: [],
        };
        if (!normalizedProduct || normalizedProduct.length > MAX_QUERY_LEN || !this.readEnabled())
            return empty;
        const cacheKey = `cph:${(0, crypto_1.createHash)('sha1').update(normalizedProduct).digest('hex')}:${region ?? '*'}:${period}`;
        const cached = await this.cache.get(cacheKey);
        if (cached)
            return cached;
        const rows = await this.prisma.communityPriceObservation.findMany({
            where: {
                attested: true,
                canonicalName: normalizedProduct,
                ...(region ? { region } : {}),
                weekStart: { gte: lookbackCutoff, lt: ceiling },
            },
            select: {
                merchantNormalized: true,
                price: true,
                currencyCode: true,
                contributorKey: true,
                weekStart: true,
                ingestWeek: true,
                trusted: true,
            },
        });
        const clusterMap = await this.buildClusterMap([...new Set(rows.map((r) => r.contributorKey))], lookbackCutoff, ceiling);
        const { currency, stores } = (0, community_price_calculator_1.aggregateCommunityPrices)(rows.map((r) => ({
            merchantNormalized: r.merchantNormalized,
            price: Number(r.price),
            currencyCode: r.currencyCode,
            contributorKey: r.contributorKey,
            weekStart: r.weekStart.toISOString().slice(0, 10),
            ingestWeek: r.ingestWeek.toISOString().slice(0, 10),
            trusted: r.trusted,
        })), this.aggOptions(displayFromWeek, clusterMap));
        const result = { ...empty, currency, stores };
        await this.cache.set(cacheKey, result, READ_CACHE_TTL_SEC);
        return result;
    }
    async searchProducts(q) {
        const term = q.trim();
        if (term.length < 2 || term.length > MAX_QUERY_LEN || !this.readEnabled())
            return [];
        const cacheKey = `cphs:${(0, crypto_1.createHash)('sha1').update(term.toLowerCase()).digest('hex')}`;
        const cached = await this.cache.get(cacheKey);
        if (cached)
            return cached;
        const k = this.getK();
        const minTrusted = this.intEnv('COMMUNITY_MIN_TRUSTED', community_price_calculator_1.DEFAULT_MIN_TRUSTED);
        const { ceiling, lookbackCutoff } = this.windows(1);
        const groups = await this.prisma.communityPriceObservation.groupBy({
            by: ['canonicalName', 'region', 'contributorKey', 'trusted'],
            where: {
                attested: true,
                canonicalName: { contains: term, mode: 'insensitive' },
                weekStart: { gte: lookbackCutoff, lt: ceiling },
            },
        });
        const byProduct = new Map();
        for (const g of groups) {
            let regions = byProduct.get(g.canonicalName);
            if (!regions) {
                regions = new Map();
                byProduct.set(g.canonicalName, regions);
            }
            let contributors = regions.get(g.region);
            if (!contributors) {
                contributors = new Map();
                regions.set(g.region, contributors);
            }
            contributors.set(g.contributorKey, (contributors.get(g.contributorKey) ?? false) || g.trusted);
        }
        const items = [];
        for (const [canonicalName, regions] of byProduct) {
            let regionsAvailable = 0;
            for (const contributors of regions.values()) {
                const trustedCount = [...contributors.values()].filter(Boolean).length;
                if (contributors.size >= k && trustedCount >= minTrusted)
                    regionsAvailable += 1;
            }
            if (regionsAvailable > 0)
                items.push({ canonicalName, regionsAvailable });
        }
        const result = items
            .sort((a, b) => b.regionsAvailable - a.regionsAvailable || a.canonicalName.localeCompare(b.canonicalName))
            .slice(0, 20);
        await this.cache.set(cacheKey, result, READ_CACHE_TTL_SEC);
        return result;
    }
    async getCommunityMap(product, region, period) {
        const normalizedProduct = product.trim();
        if (!normalizedProduct || normalizedProduct.length > MAX_QUERY_LEN || !this.readEnabled())
            return [];
        const cacheKey = `cphmap:${(0, crypto_1.createHash)('sha1').update(normalizedProduct).digest('hex')}:${region ?? '*'}:${period}`;
        const cached = await this.cache.get(cacheKey);
        if (cached)
            return cached;
        const weeks = period === '4w' ? 4 : 1;
        const { displayFromWeek, ceiling, lookbackCutoff } = this.windows(weeks);
        const rows = await this.prisma.communityPriceObservation.findMany({
            where: {
                attested: true,
                canonicalName: normalizedProduct,
                ...(region ? { region } : {}),
                weekStart: { gte: lookbackCutoff, lt: ceiling },
            },
            select: {
                merchantNormalized: true,
                region: true,
                price: true,
                currencyCode: true,
                contributorKey: true,
                weekStart: true,
                ingestWeek: true,
                trusted: true,
            },
        });
        const clusterMap = await this.buildClusterMap([...new Set(rows.map((r) => r.contributorKey))], lookbackCutoff, ceiling);
        const aggs = (0, community_price_calculator_1.aggregateCommunityMap)(rows.map((r) => ({
            merchantNormalized: r.merchantNormalized,
            region: r.region,
            price: Number(r.price),
            currencyCode: r.currencyCode,
            contributorKey: r.contributorKey,
            weekStart: r.weekStart.toISOString().slice(0, 10),
            ingestWeek: r.ingestWeek.toISOString().slice(0, 10),
            trusted: r.trusted,
        })), this.aggOptions(displayFromWeek, clusterMap));
        if (aggs.length === 0)
            return [];
        const geos = await this.prisma.communityStoreGeo.findMany({
            where: {
                attested: true,
                OR: aggs.map((a) => ({ merchantNormalized: a.merchantNormalized, region: a.region })),
            },
            select: { merchantNormalized: true, region: true, lat: true, lng: true },
        });
        const geoByKey = new Map(geos.map((g) => [`${g.merchantNormalized}|${g.region}`, g]));
        const points = [];
        const badgeEligible = [];
        for (const a of aggs) {
            const geo = geoByKey.get(`${a.merchantNormalized}|${a.region}`);
            if (!geo)
                continue;
            points.push({
                merchantName: a.merchantName,
                lat: Number(geo.lat),
                lng: Number(geo.lng),
                medianPrice: a.medianPrice,
                currencyCode: a.currencyCode,
                receiptCount: a.receiptCount,
                isCheapest: false,
            });
            badgeEligible.push(a.badgeEligible);
        }
        let cheapestIdx = -1;
        for (let i = 0; i < points.length; i++) {
            if (cheapestIdx === -1 || points[i].medianPrice < points[cheapestIdx].medianPrice)
                cheapestIdx = i;
        }
        if (cheapestIdx >= 0 && badgeEligible[cheapestIdx])
            points[cheapestIdx].isCheapest = true;
        await this.cache.set(cacheKey, points, READ_CACHE_TTL_SEC);
        return points;
    }
    async getStoreBaselines(userId, canonicalNames, merchantNormalized, lat, lng, currency) {
        try {
            if (!this.readEnabled())
                return [];
            const merchant = merchantNormalized.trim().toLowerCase();
            if (!merchant || canonicalNames.length === 0 || !currency)
                return [];
            if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0))
                return [];
            const used = await this.cache.incrementWindow(`cp:bl:${userId}`, 60 * 60 * 1000);
            if (used > this.intEnv('COMMUNITY_BASELINE_READS_PER_HOUR', BASELINE_READS_PER_HOUR))
                return [];
            const names = canonicalNames.slice(0, BASELINE_MAX_PRODUCTS);
            const city = await this.geocoding.reverseGeocode(lat, lng).catch(() => null);
            const region = (0, community_price_util_1.regionBucket)(lat, lng, city);
            const cacheKey = `cpbase:${(0, crypto_1.createHash)('sha1').update(`${merchant}|${region}|${currency}`).digest('hex')}`;
            let all = await this.cache.get(cacheKey);
            if (!all) {
                const { displayFromWeek, ceiling, lookbackCutoff } = this.windows(BASELINE_PERIOD_WEEKS);
                const rows = await this.prisma.communityPriceObservation.findMany({
                    where: {
                        attested: true,
                        merchantNormalized: merchant,
                        region,
                        currencyCode: currency,
                        weekStart: { gte: lookbackCutoff, lt: ceiling },
                    },
                    select: {
                        canonicalName: true,
                        price: true,
                        contributorKey: true,
                        weekStart: true,
                        ingestWeek: true,
                        trusted: true,
                    },
                    orderBy: [{ weekStart: 'desc' }, { id: 'asc' }],
                    take: BASELINE_MAX_ROWS,
                });
                const clusterMap = await this.buildClusterMap([...new Set(rows.map((r) => r.contributorKey))], lookbackCutoff, ceiling);
                const opts = this.aggOptions(displayFromWeek, clusterMap);
                const byProduct = new Map();
                for (const r of rows) {
                    const arr = byProduct.get(r.canonicalName) ?? [];
                    arr.push({
                        merchantNormalized: merchant,
                        price: Number(r.price),
                        currencyCode: currency,
                        contributorKey: r.contributorKey,
                        weekStart: r.weekStart.toISOString().slice(0, 10),
                        ingestWeek: r.ingestWeek.toISOString().slice(0, 10),
                        trusted: r.trusted,
                    });
                    byProduct.set(r.canonicalName, arr);
                }
                all = [];
                for (const [canonicalName, group] of byProduct) {
                    const cell = (0, community_price_calculator_1.evaluateCommunityCell)(group, opts);
                    if (cell)
                        all.push({ canonicalName, medianPrice: cell.medianPrice, currency });
                }
                await this.cache.set(cacheKey, all, READ_CACHE_TTL_SEC);
            }
            const wanted = new Set(names.map((n) => n.trim().toLowerCase()));
            return all.filter((b) => wanted.has(b.canonicalName.trim().toLowerCase()));
        }
        catch (e) {
            this.logger.warn(`getStoreBaselines skipped: ${e instanceof Error ? e.message : String(e)}`);
            return [];
        }
    }
    async recordContribution(accountId, userId, expenseId, scanAttestation) {
        await this.contribute(accountId, userId, expenseId, scanAttestation);
    }
    async contributeRescannedReceipt(accountId, userId, expenseId, scanAttestation, serverLines) {
        return this.contribute(accountId, userId, expenseId, scanAttestation, serverLines);
    }
    async contribute(accountId, userId, expenseId, scanAttestation, serverLines) {
        try {
            const salt = this.salt();
            if (!salt)
                return 'disabled';
            if (!scanAttestation)
                return 'no_attestation';
            const now = new Date();
            const att = (0, scan_attestation_util_1.verifyScanAttestation)(salt, scanAttestation, { userId, accountId, now });
            if (!att)
                return 'bad_attestation';
            const receiptMs = new Date(`${att.d}T12:00:00Z`).getTime();
            if (!Number.isFinite(receiptMs) ||
                receiptMs < now.getTime() - MAX_RECEIPT_AGE_DAYS * DAY_MS ||
                receiptMs > now.getTime() + MAX_RECEIPT_FUTURE_DAYS * DAY_MS) {
                return 'too_old';
            }
            if (!att.m || att.m.length > MAX_LABEL_LEN)
                return 'bad_attestation';
            const [lat, lng] = att.loc;
            if (lat === 0 && lng === 0)
                return 'bad_attestation';
            const user = await this.prisma.user.findUnique({
                where: { id: userId },
                select: { contributeCommunityPrices: true, createdAt: true },
            });
            if (!user?.contributeCommunityPrices)
                return 'no_consent';
            const expense = await this.prisma.expense.findFirst({
                where: { id: expenseId, accountId, isDeleted: false },
                select: {
                    account: { select: { encryptionEnabled: true } },
                    items: {
                        where: { isDeleted: false, canonicalName: { not: null } },
                        select: { canonicalName: true, quantity: true, totalPrice: true },
                    },
                },
            });
            if (!expense)
                return 'no_expense';
            if (expense.account.encryptionEnabled)
                return 'encrypted';
            const attested = new Set(att.h);
            const ignored = await this.getIgnoredNames(accountId);
            const lines = [];
            for (const item of serverLines ?? expense.items) {
                const name = item.canonicalName;
                if (!name)
                    continue;
                if (name.length > MAX_LABEL_LEN)
                    continue;
                const quantity = Number(item.quantity);
                const totalPrice = Number(item.totalPrice);
                if (!attested.has((0, scan_attestation_util_1.attestedLineHash)(name, quantity, totalPrice)))
                    continue;
                if (ignored.has(name))
                    continue;
                const price = (0, scan_attestation_util_1.attestedUnitPrice)(quantity, totalPrice);
                if (!(price > 0))
                    continue;
                lines.push({ canonicalName: name, price });
            }
            if (lines.length === 0)
                return 'no_lines';
            const accountAgeDays = (now.getTime() - user.createdAt.getTime()) / DAY_MS;
            const expenseCount = await this.prisma.expense.count({ where: { userId, isDeleted: false } });
            if (!(0, community_price_util_1.isEligibleContributor)(accountAgeDays, expenseCount, this.intEnv('COMMUNITY_MIN_ACCOUNT_AGE_DAYS', MIN_ACCOUNT_AGE_DAYS), this.intEnv('COMMUNITY_MIN_CONTRIBUTOR_EXPENSES', MIN_CONTRIBUTOR_EXPENSES))) {
                return 'not_eligible';
            }
            const sub = await this.prisma.subscription.findUnique({
                where: { userId },
                select: { tier: true, status: true, stripeSubscriptionId: true },
            });
            const trusted = (0, community_price_util_1.isTrustedContributor)(accountAgeDays, sub, this.intEnv('COMMUNITY_TRUSTED_TENURE_DAYS', TRUSTED_TENURE_DAYS));
            const contributorKey = (0, community_price_util_1.computeContributorKey)(salt, userId);
            const weekStart = (0, community_price_util_1.mondayOfWeek)(new Date(`${att.d}T12:00:00`));
            const ingestWeek = (0, community_price_util_1.mondayOfWeek)(new Date(att.iat));
            const contentKey = (0, scan_attestation_util_1.receiptContentKey)(salt, att);
            try {
                await this.prisma.communityReceiptSeen.create({ data: { contentKey, weekStart } });
            }
            catch (e) {
                if (e?.code === 'P2002')
                    return 'already_seen';
                throw e;
            }
            const releaseSeen = () => this.prisma.communityReceiptSeen
                .delete({ where: { contentKey } })
                .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'CommunityPriceService.releaseSeen'));
            try {
                const daily = await this.cache.incrementWindow(`cp:rl:d:${contributorKey}`, DAY_MS);
                const weekly = daily > RATE_LIMIT_DAILY ? 0 : await this.cache.incrementWindow(`cp:rl:w:${contributorKey}`, 7 * DAY_MS);
                if (daily > RATE_LIMIT_DAILY || weekly > RATE_LIMIT_WEEKLY) {
                    await releaseSeen();
                    return 'rate_limited';
                }
            }
            catch (e) {
                await releaseSeen();
                this.logger.warn(`recordContribution skipped (rate limiter unavailable): ${e instanceof Error ? e.message : String(e)}`);
                return 'rate_limited';
            }
            const city = await this.geocoding.reverseGeocode(lat, lng).catch(() => null);
            const region = (0, community_price_util_1.regionBucket)(lat, lng, city);
            await this.recordPinCandidate(att.m, region, contributorKey, lat, lng).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'CommunityPriceService.recordPinCandidate'));
            for (const line of lines) {
                try {
                    await this.prisma.communityPriceObservation.upsert({
                        where: {
                            community_obs_dedup: {
                                canonicalName: line.canonicalName,
                                merchantNormalized: att.m,
                                region,
                                weekStart,
                                currencyCode: att.c,
                                contributorKey,
                            },
                        },
                        create: {
                            canonicalName: line.canonicalName,
                            merchantNormalized: att.m,
                            region,
                            weekStart,
                            currencyCode: att.c,
                            price: line.price,
                            contributorKey,
                            attested: true,
                            trusted,
                            ingestWeek,
                        },
                        update: { price: line.price, trusted, attested: true },
                    });
                }
                catch (e) {
                    if (e?.code === 'P2002')
                        continue;
                    throw e;
                }
            }
            return 'contributed';
        }
        catch (e) {
            this.logger.warn(`recordContribution failed for expense ${expenseId}: ${e instanceof Error ? e.message : String(e)}`);
            return 'failed';
        }
    }
    async recordPinCandidate(merchantNormalized, region, contributorKey, lat, lng) {
        await this.prisma.communityStorePinCandidate.upsert({
            where: { community_pin_candidate_key: { merchantNormalized, region, contributorKey } },
            create: { merchantNormalized, region, contributorKey, lat, lng },
            update: {},
        });
        const rows = await this.prisma.communityStorePinCandidate.findMany({
            where: { merchantNormalized, region },
            select: { contributorKey: true, lat: true, lng: true },
            orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
            take: 200,
        });
        const pin = (0, community_store_pin_1.resolveStorePin)(rows.map((r) => ({ contributorKey: r.contributorKey, lat: Number(r.lat), lng: Number(r.lng) })), this.getK());
        if (!pin)
            return;
        await this.prisma.communityStoreGeo.upsert({
            where: { community_store_geo_key: { merchantNormalized, region, attested: true } },
            create: { merchantNormalized, region, lat: pin.lat, lng: pin.lng, attested: true },
            update: { lat: pin.lat, lng: pin.lng },
        });
    }
    async getIgnoredNames(accountId) {
        const aliases = await this.prisma.productAlias.findMany({
            where: { accountId, canonicalName: IGNORED_SENTINEL },
            select: { rawName: true },
        });
        return new Set(aliases.map((a) => a.rawName));
    }
};
exports.CommunityPriceService = CommunityPriceService;
exports.CommunityPriceService = CommunityPriceService = CommunityPriceService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        config_1.ConfigService,
        geocoding_service_1.GeocodingService,
        cache_service_1.CacheService])
], CommunityPriceService);
//# sourceMappingURL=community-price.service.js.map