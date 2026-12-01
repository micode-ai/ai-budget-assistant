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
var LeafletPromoPushCron_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.LeafletPromoPushCron = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const schedule_1 = require("@nestjs/schedule");
const prisma_service_1 = require("../../database/prisma.service");
const community_price_util_1 = require("../community-prices/community-price.util");
const notifications_service_1 = require("../notifications/notifications.service");
const ni18n = require("../notifications/notification-i18n");
const price_history_service_1 = require("../price-history/price-history.service");
const community_promo_service_1 = require("./community-promo.service");
const leaflet_push_match_service_1 = require("./leaflet-push-match.service");
const leaflet_notification_ledger_service_1 = require("./leaflet-notification-ledger.service");
const leaflet_basket_loader_1 = require("./leaflet-basket.loader");
const leaflet_basket_util_1 = require("./leaflet-basket.util");
const leaflet_push_candidates_1 = require("./leaflet-push-candidates");
const MAX_ITEMS_PER_PUSH = 3;
const PUSH_TYPE = 'leaflet_promo';
const PUSH_FLOOR_DAYS = 20 / 24;
const LOG_RETENTION_DAYS = 90;
const ymd = (d) => d.toISOString().slice(0, 10);
let LeafletPromoPushCron = LeafletPromoPushCron_1 = class LeafletPromoPushCron {
    constructor(prisma, config, promos, priceHistory, matcher, ledger, notifications) {
        this.prisma = prisma;
        this.config = config;
        this.promos = promos;
        this.priceHistory = priceHistory;
        this.matcher = matcher;
        this.ledger = ledger;
        this.notifications = notifications;
        this.logger = new common_1.Logger(LeafletPromoPushCron_1.name);
    }
    async handle() {
        try {
            await this.run(new Date());
        }
        catch (e) {
            this.logger.warn(`leaflet promo push run failed: ${e instanceof Error ? e.message : String(e)}`);
        }
    }
    async run(now) {
        if (this.config.get('COMMUNITY_PROMOS_ENABLED') !== 'true')
            return;
        const today = ymd(now);
        const active = (await this.promos.confirmedActive(now)).filter((p) => p.validFrom <= today && p.validTo >= today);
        if (active.length === 0)
            return;
        const byChain = new Map();
        for (const p of active) {
            const chain = (0, community_price_util_1.normalizeCommunityMerchant)(p.chain);
            if (!chain)
                continue;
            const list = byChain.get(chain);
            if (list)
                list.push(p);
            else
                byChain.set(chain, [p]);
        }
        if (byChain.size === 0)
            return;
        let sent = 0;
        const pages = (0, leaflet_push_candidates_1.pushCandidatePages)(this.prisma);
        for await (const batch of pages) {
            for (const user of batch) {
                try {
                    if (await this.processUser(user, byChain, now))
                        sent++;
                }
                catch (e) {
                    this.logger.warn(`leaflet promo push failed for user ${user.id}: ${e instanceof Error ? e.message : String(e)}`);
                }
            }
        }
        if (sent > 0)
            this.logger.log(`Sent ${sent} leaflet promo push(es)`);
    }
    async processUser(user, byChain, now) {
        const accountId = user.defaultAccountId;
        if (!accountId)
            return false;
        if (await this.ledger.withinFloor(accountId, PUSH_TYPE, PUSH_FLOOR_DAYS, now))
            return false;
        const chains = await (0, leaflet_push_candidates_1.pushableChains)(this.prisma, accountId, now);
        if (!chains)
            return false;
        const atChains = [...chains].flatMap((c) => byChain.get(c) ?? []);
        if (atChains.length === 0)
            return false;
        const pushed = await this.ledger.recordedKeys(accountId, atChains.map((p) => p.key));
        const candidates = atChains.filter((p) => !pushed.has(p.key));
        if (candidates.length === 0)
            return false;
        const { basket, rows } = await (0, leaflet_basket_loader_1.loadUsualBasket)(this.prisma, this.priceHistory, accountId, now);
        if (basket.length === 0)
            return false;
        const pairs = await this.matcher.match(basket, candidates);
        if (pairs.length === 0)
            return false;
        const items = [];
        let pushKey = null;
        for (const pair of pairs) {
            if (items.length >= MAX_ITEMS_PER_PUSH)
                break;
            const promo = candidates[pair.promoIndex];
            const id = await this.ledger.recordWithId(accountId, PUSH_TYPE, promo.key);
            if (!id)
                continue;
            pushKey ??= id;
            const usual = (0, leaflet_basket_util_1.usualPrice)(rows, pair.basketName, promo.currencyCode, now);
            items.push({
                name: pair.basketName,
                chain: promo.chain,
                promoPrice: promo.promoPrice.toFixed(2),
                currencyCode: promo.currencyCode,
                usualPrice: usual != null ? usual.toFixed(2) : null,
                condition: promo.condition,
                validTo: promo.validTo,
            });
        }
        if (!pushKey || items.length === 0)
            return false;
        return this.notifications.sendToUser(user.id, (lang) => ni18n.leafletPromoTitle(lang), (lang) => ni18n.leafletPromoBody(lang, items), { type: PUSH_TYPE, pushKey }, PUSH_TYPE);
    }
    async cleanupOldLogs() {
        try {
            const deleted = await this.ledger.deleteOlderThan(LOG_RETENTION_DAYS);
            if (deleted)
                this.logger.log(`cleaned ${deleted} old leaflet notification log rows`);
        }
        catch (e) {
            this.logger.warn(`leaflet notification log cleanup failed: ${e instanceof Error ? e.message : String(e)}`);
        }
    }
};
exports.LeafletPromoPushCron = LeafletPromoPushCron;
__decorate([
    (0, schedule_1.Cron)('0 9 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], LeafletPromoPushCron.prototype, "handle", null);
__decorate([
    (0, schedule_1.Cron)('15 3 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], LeafletPromoPushCron.prototype, "cleanupOldLogs", null);
exports.LeafletPromoPushCron = LeafletPromoPushCron = LeafletPromoPushCron_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        config_1.ConfigService,
        community_promo_service_1.CommunityPromoService,
        price_history_service_1.PriceHistoryService,
        leaflet_push_match_service_1.LeafletPushMatchService,
        leaflet_notification_ledger_service_1.LeafletNotificationLedger,
        notifications_service_1.NotificationsService])
], LeafletPromoPushCron);
//# sourceMappingURL=leaflet-promo-push.cron.js.map