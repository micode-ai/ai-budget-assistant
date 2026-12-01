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
var LeafletsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.LeafletsService = exports.PERSONAL_STALE_READ_MS = exports.LEAFLET_PDF_MAX_BYTES = exports.LEAFLET_PAGE_CAP = void 0;
const common_1 = require("@nestjs/common");
const node_crypto_1 = require("node:crypto");
const prisma_service_1 = require("../../database/prisma.service");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const price_history_service_1 = require("../price-history/price-history.service");
const receipt_pdf_service_1 = require("../ai/services/receipt-pdf.service");
const community_price_util_1 = require("../community-prices/community-price.util");
const leaflet_budget_service_1 = require("./leaflet-budget.service");
const leaflet_reader_service_1 = require("./leaflet-reader.service");
const community_promo_service_1 = require("./community-promo.service");
const leaflet_basket_util_1 = require("./leaflet-basket.util");
const leaflet_basket_loader_1 = require("./leaflet-basket.loader");
exports.LEAFLET_PAGE_CAP = 10;
exports.LEAFLET_PDF_MAX_BYTES = 10 * 1024 * 1024;
const DAY_MS = 86_400_000;
const DEFAULT_TTL_DAYS = 7;
exports.PERSONAL_STALE_READ_MS = 30 * 60 * 1000;
const ymdToDate = (s) => new Date(`${s}T00:00:00.000Z`);
const dateToYmd = (d) => (d ? d.toISOString().slice(0, 10) : null);
const num = (v) => (v == null ? null : Number(v));
function isLimitError(err) {
    if (!(err instanceof common_1.ForbiddenException))
        return false;
    const res = err.getResponse();
    return typeof res === 'object' && res !== null && res.code === 'LEAFLET_LIMIT';
}
function base64Bytes(b64) {
    const padding = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
    return Math.floor((b64.length * 3) / 4) - padding;
}
let LeafletsService = LeafletsService_1 = class LeafletsService {
    constructor(prisma, budget, reader, priceHistory, pdf, promos) {
        this.prisma = prisma;
        this.budget = budget;
        this.reader = reader;
        this.priceHistory = priceHistory;
        this.pdf = pdf;
        this.promos = promos;
        this.logger = new common_1.Logger(LeafletsService_1.name);
        this.activeReads = new Map();
    }
    async create(accountId, userId, dto) {
        await this.loadContext(accountId);
        const now = new Date();
        const leaflet = await this.prisma.leaflet.create({
            data: {
                accountId,
                userId,
                kind: 'personal',
                source: dto.source,
                platform: dto.platform ?? null,
                createdAt: now,
                expiresAt: new Date(now.getTime() + DEFAULT_TTL_DAYS * DAY_MS),
            },
            select: { id: true },
        });
        return { id: leaflet.id };
    }
    async readPage(accountId, userId, leafletId, dto, isAdmin) {
        const leaflet = await this.findOwned(accountId, leafletId);
        if (leaflet.pagesRead + leaflet.pagesUnreadable >= exports.LEAFLET_PAGE_CAP) {
            await this.countDropped(leafletId, 1);
            throw new common_1.ConflictException({ message: `At most ${exports.LEAFLET_PAGE_CAP} pages per leaflet.`, code: 'PAGE_CAP' });
        }
        const ctx = await this.loadContext(accountId);
        if (!isAdmin) {
            try {
                await this.budget.consume(userId, accountId, 1);
            }
            catch (err) {
                if (isLimitError(err))
                    await this.countDropped(leafletId, 1);
                throw err;
            }
        }
        return this.processPage(leafletId, userId, dto.imageBase64, dto.mimeType ?? 'image/jpeg', ctx, isAdmin, 'done');
    }
    async startPdf(accountId, userId, leafletId, dto, isAdmin) {
        await this.findOwned(accountId, leafletId);
        if (base64Bytes(dto.pdfBase64) > exports.LEAFLET_PDF_MAX_BYTES) {
            throw new common_1.PayloadTooLargeException({
                message: 'Leaflet PDF is larger than 10 MB — share screenshots instead.',
                code: 'PDF_TOO_LARGE',
            });
        }
        const ctx = await this.loadContext(accountId);
        if (!isAdmin) {
            const { used, limit } = await this.budget.get(userId);
            if (used >= limit) {
                await this.prisma.leaflet.update({ where: { id: leafletId }, data: { status: 'failed' } });
                throw new common_1.ForbiddenException({
                    message: `Leaflet page limit reached (${limit} per month).`,
                    code: 'LEAFLET_LIMIT',
                });
            }
        }
        const buf = Buffer.from(dto.pdfBase64, 'base64');
        await this.prisma.leaflet.update({ where: { id: leafletId }, data: { status: 'reading' } });
        void this.readPdf(accountId, userId, leafletId, buf, isAdmin, ctx).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'LeafletsService.readPdf'));
        return { id: leafletId };
    }
    async readPdf(accountId, userId, leafletId, buf, isAdmin, preloaded) {
        this.activeReads.set(leafletId, Date.now());
        try {
            const [pages, total] = await Promise.all([
                this.pdf.renderToPngs(buf, undefined, exports.LEAFLET_PAGE_CAP),
                this.pdf.countPages(buf),
            ]);
            const beyondCap = Math.max(0, (total ?? pages.length) - Math.max(pages.length, exports.LEAFLET_PAGE_CAP));
            if (beyondCap > 0)
                await this.countDropped(leafletId, beyondCap);
            const ctx = preloaded ?? (await this.loadContext(accountId));
            const current = await this.prisma.leaflet.findUnique({ where: { id: leafletId } });
            let accepted = current ? current.pagesRead + current.pagesUnreadable : 0;
            for (let i = 0; i < pages.length; i++) {
                const remaining = pages.length - i;
                if (accepted >= exports.LEAFLET_PAGE_CAP) {
                    await this.countDropped(leafletId, remaining);
                    break;
                }
                if (!isAdmin) {
                    try {
                        await this.budget.consume(userId, accountId, 1);
                    }
                    catch (err) {
                        if (!isLimitError(err))
                            throw err;
                        await this.countDropped(leafletId, remaining);
                        break;
                    }
                }
                await this.processPage(leafletId, userId, pages[i].toString('base64'), 'image/png', ctx, isAdmin, 'reading');
                this.activeReads.set(leafletId, Date.now());
                accepted++;
            }
            await this.prisma.leaflet.update({ where: { id: leafletId }, data: { status: 'done' } });
        }
        catch (err) {
            await this.prisma.leaflet.update({ where: { id: leafletId }, data: { status: 'failed' } });
            throw err;
        }
        finally {
            this.activeReads.delete(leafletId);
        }
    }
    async findOne(accountId, leafletId) {
        const leaflet = await this.prisma.leaflet.findFirst({
            where: { id: leafletId, accountId, kind: 'personal' },
            include: { items: { orderBy: [{ page: 'asc' }, { name: 'asc' }] } },
        });
        if (!leaflet)
            throw new common_1.NotFoundException('Leaflet not found');
        await this.expireStaleRead(leaflet);
        return this.toResult(leaflet, leaflet.items);
    }
    async findActive(accountId) {
        const leaflets = await this.prisma.leaflet.findMany({
            where: { accountId, kind: 'personal', expiresAt: { gt: new Date() } },
            include: { items: { orderBy: [{ page: 'asc' }, { name: 'asc' }] } },
            orderBy: { createdAt: 'desc' },
        });
        await Promise.all(leaflets.map((l) => this.expireStaleRead(l)));
        return leaflets.map((l) => this.toResult(l, l.items));
    }
    async markAdded(accountId, itemId) {
        const { count } = await this.prisma.leafletItem.updateMany({
            where: { id: itemId, addedToListAt: null, leaflet: { accountId } },
            data: { addedToListAt: new Date() },
        });
        if (count > 0)
            return;
        const exists = await this.prisma.leafletItem.findFirst({
            where: { id: itemId, leaflet: { accountId } },
            select: { id: true },
        });
        if (!exists)
            throw new common_1.NotFoundException('Leaflet item not found');
    }
    async markPushOpened(userId, pushKey) {
        const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { defaultAccountId: true } });
        if (!user?.defaultAccountId)
            return;
        await this.prisma.leafletNotificationLog.updateMany({
            where: { id: pushKey, accountId: user.defaultAccountId, openedAt: null },
            data: { openedAt: new Date() },
        });
    }
    async findOwned(accountId, leafletId) {
        const leaflet = await this.prisma.leaflet.findFirst({ where: { id: leafletId, accountId, kind: 'personal' } });
        if (!leaflet)
            throw new common_1.NotFoundException('Leaflet not found');
        return leaflet;
    }
    async expireStaleRead(l) {
        if (l.status !== 'reading')
            return;
        const lastProgress = this.activeReads.get(l.id) ?? l.createdAt.getTime();
        if (Date.now() - lastProgress <= exports.PERSONAL_STALE_READ_MS)
            return;
        await this.prisma.leaflet.updateMany({ where: { id: l.id, status: 'reading' }, data: { status: 'failed' } });
        l.status = 'failed';
        this.logger.warn(`[Leaflet] ${l.id}: read made no progress for 30 min — marked failed`);
    }
    async countDropped(leafletId, pages) {
        await this.prisma.leaflet.update({ where: { id: leafletId }, data: { pagesDropped: { increment: pages } } });
    }
    async loadContext(accountId) {
        const account = await this.prisma.account.findUnique({
            where: { id: accountId },
            select: { currencyCode: true, encryptionTier: true },
        });
        if (!account)
            throw new common_1.NotFoundException('Account not found');
        if (account.encryptionTier >= 2) {
            throw new common_1.ForbiddenException({
                message: 'Usual prices cannot be computed because item prices are encrypted on this account.',
                code: 'ENCRYPTED_ACCOUNT',
            });
        }
        const { basket, rows } = await (0, leaflet_basket_loader_1.loadUsualBasket)(this.prisma, this.priceHistory, accountId, new Date());
        if (basket.length === 0) {
            throw new common_1.UnprocessableEntityException({
                message: 'Scan a few receipts first — there is no usual basket to compare a leaflet with.',
                code: 'EMPTY_BASKET',
            });
        }
        return { basket, rows, currency: account.currencyCode };
    }
    async processPage(leafletId, userId, imageBase64, mimeType, ctx, isAdmin, status) {
        let read;
        try {
            read = await this.reader.readPage(imageBase64, mimeType, ctx.basket, ctx.currency);
        }
        catch (err) {
            this.logger.warn(`[Leaflet] page read failed for ${leafletId}: ${err instanceof Error ? err.message : err}`);
            read = { readable: false, chain: null, validFrom: null, validTo: null, items: [] };
        }
        const current = await this.prisma.leaflet.findUnique({ where: { id: leafletId } });
        const pageNo = (current ? current.pagesRead + current.pagesUnreadable : 0) + 1;
        if (!read.readable) {
            if (!isAdmin)
                await this.budget.refund(userId, 1);
            await this.prisma.leaflet.update({
                where: { id: leafletId },
                data: { pagesUnreadable: { increment: 1 }, status },
            });
            this.logger.log(`[Leaflet] ${leafletId} page ${pageNo}: unreadable`);
            return { page: pageNo, readable: false, matches: [], unmatchedCount: 0 };
        }
        const now = new Date();
        const used = new Set();
        const items = read.items.map((item) => {
            const basketName = item.basketIndex == null ? null : (0, leaflet_basket_util_1.resolveBasketIndex)(item.basketIndex, ctx.basket, used);
            return {
                id: (0, node_crypto_1.randomUUID)(),
                leafletId,
                page: pageNo,
                name: item.name,
                canonicalName: item.canonicalName,
                promoPrice: item.promoPrice,
                regularPrice: item.regularPrice,
                currencyCode: item.currencyCode,
                condition: item.condition,
                validFrom: item.validFrom ? ymdToDate(item.validFrom) : null,
                validTo: item.validTo ? ymdToDate(item.validTo) : null,
                basketName,
                usualPrice: basketName ? (0, leaflet_basket_util_1.usualPrice)(ctx.rows, basketName, item.currencyCode, now) : null,
            };
        });
        await this.prisma.leafletItem.createMany({ data: items });
        const header = {};
        const chain = (0, community_price_util_1.normalizeCommunityMerchant)(read.chain);
        if (!current?.chain && chain)
            header.chain = chain;
        if (!current?.validFrom && read.validFrom)
            header.validFrom = ymdToDate(read.validFrom);
        if (!current?.validTo && read.validTo) {
            header.validTo = ymdToDate(read.validTo);
            header.expiresAt = new Date(header.validTo.getTime() + DAY_MS);
        }
        if (!current?.currencyCode && items[0])
            header.currencyCode = items[0].currencyCode;
        await this.prisma.leaflet.update({
            where: { id: leafletId },
            data: { ...header, pagesRead: { increment: 1 }, status },
        });
        void this.promos
            .contribute(userId, current?.chain ?? chain, read.items, dateToYmd(current?.validFrom ?? null) ?? read.validFrom, dateToYmd(current?.validTo ?? null) ?? read.validTo, { isAdmin, leafletId })
            .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'LeafletsService.contributePromos'));
        const matches = items.filter((i) => i.basketName != null).map((i) => this.toMatch(i));
        const unmatchedCount = items.length - matches.length;
        this.logger.log(`[Leaflet] ${leafletId} page ${pageNo}: ${items.length} items, ${matches.length} matched, ${unmatchedCount} unmatched`);
        return { page: pageNo, readable: true, matches, unmatchedCount };
    }
    toMatch(i) {
        return {
            itemId: i.id,
            name: i.name,
            promoPrice: Number(i.promoPrice),
            regularPrice: num(i.regularPrice),
            currencyCode: i.currencyCode,
            condition: i.condition,
            basketName: i.basketName,
            usualPrice: num(i.usualPrice),
        };
    }
    toResult(leaflet, items) {
        const matches = items.filter((i) => i.basketName != null).map((i) => this.toMatch(i));
        return {
            id: leaflet.id,
            chain: leaflet.chain,
            validFrom: dateToYmd(leaflet.validFrom),
            validTo: dateToYmd(leaflet.validTo),
            status: leaflet.status,
            pagesRead: leaflet.pagesRead,
            pagesUnreadable: leaflet.pagesUnreadable,
            pagesDropped: leaflet.pagesDropped,
            matches,
            unmatchedCount: items.length - matches.length,
        };
    }
};
exports.LeafletsService = LeafletsService;
exports.LeafletsService = LeafletsService = LeafletsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        leaflet_budget_service_1.LeafletBudgetService,
        leaflet_reader_service_1.LeafletReaderService,
        price_history_service_1.PriceHistoryService,
        receipt_pdf_service_1.ReceiptPdfService,
        community_promo_service_1.CommunityPromoService])
], LeafletsService);
//# sourceMappingURL=leaflets.service.js.map