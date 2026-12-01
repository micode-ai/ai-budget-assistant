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
var CommunityPromoService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.CommunityPromoService = exports.PROMO_MAX_CONDITION_LEN = exports.PROMO_MAX_LABEL_LEN = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const community_price_util_1 = require("../community-prices/community-price.util");
const scan_attestation_util_1 = require("../community-prices/scan-attestation.util");
const community_promo_util_1 = require("./community-promo.util");
const DAY_MS = 86_400_000;
const DAY_SEC = 86_400;
const LEAFLETS_PER_DAY = 3;
exports.PROMO_MAX_LABEL_LEN = 64;
exports.PROMO_MAX_CONDITION_LEN = 80;
const DEFAULT_PROMO_K = 3;
const DEFAULT_PROMO_MIN_TRUSTED = 2;
const YMD = /^\d{4}-\d{2}-\d{2}$/;
const CURRENCY = /^[A-Z]{3}$/;
const todayUtc = (now) => new Date(`${now.toISOString().slice(0, 10)}T00:00:00.000Z`);
function parseYmd(s) {
    if (!s || !YMD.test(s))
        return null;
    const d = new Date(`${s}T00:00:00.000Z`);
    return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === s ? d : null;
}
let CommunityPromoService = CommunityPromoService_1 = class CommunityPromoService {
    constructor(prisma, config, cache) {
        this.prisma = prisma;
        this.config = config;
        this.cache = cache;
        this.logger = new common_1.Logger(CommunityPromoService_1.name);
    }
    enabled() {
        return this.flagOn() && this.salt() !== null;
    }
    flagOn() {
        return this.config.get('COMMUNITY_PROMOS_ENABLED') === 'true';
    }
    salt() {
        return (0, scan_attestation_util_1.usableCommunitySalt)(this.config.get('COMMUNITY_PRICE_SALT'));
    }
    contributorKeyFor(userId) {
        const salt = this.salt();
        return salt ? (0, community_price_util_1.computeContributorKey)(salt, userId) : null;
    }
    intEnv(key, fallback, min = 0) {
        const raw = parseInt(this.config.get(key) ?? '', 10);
        return Number.isFinite(raw) && raw >= min ? raw : fallback;
    }
    async contribute(userId, chain, items, validFrom, validTo, opts = {}) {
        try {
            const salt = this.salt();
            if (!this.flagOn() || !salt)
                return 'disabled';
            const isAdmin = opts.isAdmin === true;
            const now = new Date();
            let user = null;
            if (!isAdmin) {
                user = await this.prisma.user.findUnique({
                    where: { id: userId },
                    select: { contributeCommunityPrices: true, leafletConsentNoticeAt: true, createdAt: true },
                });
                if (!user?.contributeCommunityPrices)
                    return 'no_consent';
                if (!user.leafletConsentNoticeAt)
                    return 'no_notice';
            }
            const chainName = chain?.trim() ?? '';
            const from = parseYmd(validFrom);
            const to = parseYmd(validTo);
            if (!chainName ||
                chainName.length > exports.PROMO_MAX_LABEL_LEN ||
                !from ||
                !to ||
                from.getTime() > to.getTime() ||
                to.getTime() < todayUtc(now).getTime()) {
                return 'no_validity';
            }
            const contributorKey = (0, community_price_util_1.computeContributorKey)(salt, userId);
            let trusted = true;
            if (user) {
                const accountAgeDays = (now.getTime() - user.createdAt.getTime()) / DAY_MS;
                const expenseCount = await this.prisma.expense.count({ where: { userId, isDeleted: false } });
                if (!(0, community_price_util_1.isEligibleContributor)(accountAgeDays, expenseCount, this.intEnv('COMMUNITY_MIN_ACCOUNT_AGE_DAYS', community_price_util_1.COMMUNITY_MIN_ACCOUNT_AGE_DAYS), this.intEnv('COMMUNITY_MIN_CONTRIBUTOR_EXPENSES', community_price_util_1.COMMUNITY_MIN_CONTRIBUTOR_EXPENSES))) {
                    return 'not_eligible';
                }
                if (!(await this.admitLeaflet(contributorKey, opts.leafletId)))
                    return 'rate_limited';
                const sub = await this.prisma.subscription.findUnique({
                    where: { userId },
                    select: { tier: true, status: true, stripeSubscriptionId: true },
                });
                trusted = (0, community_price_util_1.isTrustedContributor)(accountAgeDays, sub, this.intEnv('COMMUNITY_TRUSTED_TENURE_DAYS', community_price_util_1.COMMUNITY_TRUSTED_TENURE_DAYS));
            }
            const rows = [];
            for (const item of items) {
                const name = item.canonicalName?.trim();
                if (!name || name.length > exports.PROMO_MAX_LABEL_LEN)
                    continue;
                const price = Math.round(Number(item.promoPrice) * 100) / 100;
                if (!Number.isFinite(price) || price <= 0)
                    continue;
                if (!CURRENCY.test(item.currencyCode ?? ''))
                    continue;
                const condition = item.condition?.trim();
                rows.push({
                    chain: chainName,
                    canonicalName: name,
                    promoPrice: price,
                    currencyCode: item.currencyCode,
                    condition: condition && condition.length <= exports.PROMO_MAX_CONDITION_LEN ? condition : null,
                    validFrom: from,
                    validTo: to,
                    contributorKey,
                    trusted,
                    isAdmin,
                    adminLeafletId: null,
                });
            }
            if (rows.length > 0) {
                await this.prisma.communityPromoObservation.createMany({ data: rows, skipDuplicates: true });
            }
            return 'ok';
        }
        catch (e) {
            this.logger.warn(`contribute failed: ${e instanceof Error ? e.message : String(e)}`);
            return 'failed';
        }
    }
    async admitLeaflet(contributorKey, leafletId) {
        const verdictKey = leafletId ? `promo:contrib:lf:${contributorKey}:${leafletId}` : null;
        if (verdictKey) {
            const verdict = await this.cache.get(verdictKey);
            if (verdict === 'ok')
                return true;
            if (verdict === 'limited')
                return false;
        }
        let count;
        try {
            count = await this.cache.incrementWindow(`promo:contrib:${contributorKey}`, DAY_MS);
        }
        catch (e) {
            this.logger.warn(`contribute skipped (rate limiter unavailable): ${e instanceof Error ? e.message : String(e)}`);
            return false;
        }
        const ok = count <= LEAFLETS_PER_DAY;
        if (verdictKey)
            await this.cache.set(verdictKey, ok ? 'ok' : 'limited', DAY_SEC);
        return ok;
    }
    async confirmedActive(now) {
        const rows = await this.prisma.communityPromoObservation.findMany({
            where: { validTo: { gte: todayUtc(now) } },
            select: {
                chain: true,
                canonicalName: true,
                promoPrice: true,
                currencyCode: true,
                condition: true,
                validFrom: true,
                validTo: true,
                contributorKey: true,
                trusted: true,
                isAdmin: true,
                adminLeafletId: true,
            },
        });
        const leafletIds = [...new Set(rows.map((r) => r.adminLeafletId).filter((id) => !!id))];
        const live = new Set();
        if (leafletIds.length > 0) {
            const leaflets = await this.prisma.leaflet.findMany({
                where: { id: { in: leafletIds } },
                select: { id: true, unpublishedAt: true },
            });
            for (const l of leaflets)
                if (!l.unpublishedAt)
                    live.add(l.id);
        }
        const today = todayUtc(now).toISOString().slice(0, 10);
        const groups = new Map();
        for (const r of rows) {
            if (r.adminLeafletId && !live.has(r.adminLeafletId))
                continue;
            if (r.validFrom.toISOString().slice(0, 10) > today)
                continue;
            const key = (0, community_promo_util_1.promoKey)(r);
            const group = groups.get(key);
            if (group)
                group.push(r);
            else
                groups.set(key, [r]);
        }
        const k = this.intEnv('COMMUNITY_PROMO_K', DEFAULT_PROMO_K, 1);
        const minTrusted = this.intEnv('COMMUNITY_PROMO_MIN_TRUSTED', DEFAULT_PROMO_MIN_TRUSTED);
        const out = [];
        for (const [key, group] of groups) {
            if (!(0, community_promo_util_1.isPromoConfirmed)(group, k, minTrusted))
                continue;
            const first = group.find((r) => r.isAdmin) ?? group[0];
            out.push({
                key,
                chain: first.chain,
                canonicalName: first.canonicalName,
                promoPrice: Number(first.promoPrice),
                currencyCode: first.currencyCode,
                condition: group.find((r) => r.isAdmin && r.condition)?.condition ?? group.find((r) => r.trusted && r.condition)?.condition ?? null,
                validFrom: first.validFrom.toISOString().slice(0, 10),
                validTo: first.validTo.toISOString().slice(0, 10),
            });
        }
        return out;
    }
};
exports.CommunityPromoService = CommunityPromoService;
exports.CommunityPromoService = CommunityPromoService = CommunityPromoService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        config_1.ConfigService,
        cache_service_1.CacheService])
], CommunityPromoService);
//# sourceMappingURL=community-promo.service.js.map