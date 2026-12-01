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
var LeafletsAdminService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.LeafletsAdminService = exports.STALE_READ_MS = exports.LEAFLET_ADMIN_MAX_MB = exports.LEAFLET_ADMIN_MAX_PAGES = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const node_crypto_1 = require("node:crypto");
const prisma_service_1 = require("../../database/prisma.service");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const admin_emails_util_1 = require("../admin/admin-emails.util");
const receipt_pdf_service_1 = require("../ai/services/receipt-pdf.service");
const community_price_util_1 = require("../community-prices/community-price.util");
const community_promo_service_1 = require("./community-promo.service");
const leaflet_reader_service_1 = require("./leaflet-reader.service");
const leaflet_push_candidates_1 = require("./leaflet-push-candidates");
exports.LEAFLET_ADMIN_MAX_PAGES = 60;
exports.LEAFLET_ADMIN_MAX_MB = 50;
const DAY_MS = 86_400_000;
const PUSH_TYPE = 'leaflet_promo';
const LIST_LIMIT = 100;
const DEFAULT_STATS_DAYS = 30;
const MAX_STATS_DAYS = 365;
const DRAFT_TTL_DAYS = 30;
const FALLBACK_CURRENCY = 'PLN';
exports.STALE_READ_MS = 30 * 60 * 1000;
const IMAGE_MIME = /^image\/(png|jpeg|jpg|webp)$/;
const PDF_MIME = 'application/pdf';
const CURRENCY = /^[A-Z]{3}$/;
const ymdToDate = (s) => new Date(`${s}T00:00:00.000Z`);
const dateToYmd = (d) => (d ? d.toISOString().slice(0, 10) : null);
const iso = (d) => (d ? d.toISOString() : null);
const num = (v) => (v == null ? null : Number(v));
const todayUtc = (now) => ymdToDate(now.toISOString().slice(0, 10));
const isLive = (l) => !!l.publishedAt && !l.unpublishedAt;
let LeafletsAdminService = LeafletsAdminService_1 = class LeafletsAdminService {
    constructor(prisma, config, reader, pdf, promos) {
        this.prisma = prisma;
        this.config = config;
        this.reader = reader;
        this.pdf = pdf;
        this.promos = promos;
        this.logger = new common_1.Logger(LeafletsAdminService_1.name);
        this.activeReads = new Map();
    }
    async upload(adminUserId, files) {
        const source = this.toSource(files);
        const maxBytes = this.intEnv('LEAFLET_ADMIN_MAX_MB', exports.LEAFLET_ADMIN_MAX_MB) * 1024 * 1024;
        const total = files.reduce((sum, f) => sum + (f.size ?? f.buffer.length), 0);
        if (total > maxBytes) {
            throw new common_1.PayloadTooLargeException({
                message: `A leaflet upload is limited to ${maxBytes / 1024 / 1024} MB.`,
                code: 'LEAFLET_TOO_LARGE',
            });
        }
        const user = await this.prisma.user.findUnique({ where: { id: adminUserId }, select: { currencyCode: true } });
        const currency = user?.currencyCode ?? FALLBACK_CURRENCY;
        const now = new Date();
        const leaflet = await this.prisma.leaflet.create({
            data: {
                accountId: null,
                userId: adminUserId,
                kind: 'admin',
                source: 'admin',
                platform: null,
                status: 'reading',
                createdAt: now,
                expiresAt: new Date(now.getTime() + DRAFT_TTL_DAYS * DAY_MS),
            },
            select: { id: true },
        });
        void this.readAll(leaflet.id, source, currency).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'LeafletsAdminService.readAll'));
        return { id: leaflet.id };
    }
    async readAll(leafletId, source, currency) {
        const maxPages = this.intEnv('LEAFLET_ADMIN_MAX_PAGES', exports.LEAFLET_ADMIN_MAX_PAGES);
        this.activeReads.set(leafletId, Date.now());
        try {
            const { read, dropped } = source.kind === 'pdf'
                ? await this.readPdf(leafletId, source.buffer, maxPages, currency)
                : await this.readImages(leafletId, source.files, maxPages, currency);
            await this.prisma.leaflet.updateMany({ where: { id: leafletId, status: 'reading' }, data: { status: 'done' } });
            this.logger.log(`[Leaflet admin] ${leafletId}: read ${read} page(s), ${dropped} dropped`);
        }
        catch (err) {
            await this.prisma.leaflet.update({ where: { id: leafletId }, data: { status: 'failed' } });
            throw err;
        }
        finally {
            this.activeReads.delete(leafletId);
        }
    }
    async readImages(leafletId, files, maxPages, currency) {
        const pages = files.slice(0, maxPages).map((f) => ({ buffer: f.buffer, mimeType: f.mimetype }));
        const dropped = files.length - pages.length;
        await this.addDropped(leafletId, dropped);
        for (let i = 0; i < pages.length; i++) {
            const { buffer, mimeType } = pages[i];
            pages[i] = { buffer: Buffer.alloc(0), mimeType };
            await this.readOne(leafletId, i + 1, buffer.toString('base64'), mimeType, currency);
            this.activeReads.set(leafletId, Date.now());
        }
        return { read: pages.length, dropped };
    }
    async readPdf(leafletId, pdf, maxPages, currency) {
        const count = await this.pdf.countPages(pdf);
        const last = count == null ? maxPages : Math.min(count, maxPages);
        let dropped = count == null ? 0 : count - last;
        await this.addDropped(leafletId, dropped);
        let pageNo = 0;
        try {
            for await (const chunk of this.pdf.renderPageChunks(pdf, last)) {
                for (let i = 0; i < chunk.length && pageNo < last; i++) {
                    const buffer = chunk[i];
                    chunk[i] = Buffer.alloc(0);
                    pageNo++;
                    await this.readOne(leafletId, pageNo, buffer.toString('base64'), 'image/png', currency);
                    this.activeReads.set(leafletId, Date.now());
                }
            }
        }
        catch (err) {
            if (pageNo === 0)
                throw err;
            const lost = count == null ? 0 : last - pageNo;
            this.logger.warn(`[Leaflet admin] ${leafletId}: rendering stopped after page ${pageNo} (${lost} more dropped): ${err instanceof Error ? err.message : String(err)}`);
            await this.addDropped(leafletId, lost);
            dropped += lost;
        }
        return { read: pageNo, dropped };
    }
    async addDropped(leafletId, n) {
        if (n > 0) {
            await this.prisma.leaflet.update({ where: { id: leafletId }, data: { pagesDropped: { increment: n } } });
        }
    }
    async list() {
        const rows = await this.prisma.leaflet.findMany({
            where: { kind: 'admin' },
            include: { _count: { select: { items: true } } },
            orderBy: { createdAt: 'desc' },
            take: LIST_LIMIT,
        });
        await Promise.all(rows.map((l) => this.expireStaleRead(l)));
        return rows.map((l) => this.toSummary(l, l._count.items));
    }
    async findOne(id) {
        const l = await this.findAdmin(id);
        return { ...this.toSummary(l, l.items.length), items: l.items.map((i) => this.toItem(i)) };
    }
    async updateLeaflet(id, dto) {
        const l = await this.findAdmin(id);
        this.assertEditable(l);
        const data = {};
        if (dto.chain !== undefined) {
            const chain = (0, community_price_util_1.normalizeCommunityMerchant)(dto.chain);
            if (!chain || chain.length > community_promo_service_1.PROMO_MAX_LABEL_LEN) {
                throw new common_1.BadRequestException({ message: 'Unrecognised chain name.', code: 'INVALID_CHAIN' });
            }
            data.chain = chain;
        }
        if (dto.validFrom !== undefined)
            data.validFrom = dto.validFrom ? ymdToDate(dto.validFrom) : null;
        if (dto.validTo !== undefined) {
            data.validTo = dto.validTo ? ymdToDate(dto.validTo) : null;
            if (data.validTo)
                data.expiresAt = new Date(data.validTo.getTime() + DAY_MS);
        }
        await this.prisma.leaflet.update({ where: { id }, data });
        return this.findOne(id);
    }
    async updateItem(id, itemId, dto) {
        const l = await this.findAdmin(id);
        this.assertEditable(l);
        const item = await this.findItem(id, itemId);
        const data = {};
        if (dto.name !== undefined)
            data.name = dto.name;
        if (dto.canonicalName !== undefined)
            data.canonicalName = dto.canonicalName;
        if (dto.promoPrice !== undefined)
            data.promoPrice = Math.round(dto.promoPrice * 100) / 100;
        if (dto.regularPrice !== undefined) {
            data.regularPrice = dto.regularPrice == null ? null : Math.round(dto.regularPrice * 100) / 100;
        }
        if (dto.condition !== undefined)
            data.condition = dto.condition ? dto.condition : null;
        const updated = await this.prisma.leafletItem.update({ where: { id: item.id }, data });
        return this.toItem(updated);
    }
    async deleteItem(id, itemId) {
        const l = await this.findAdmin(id);
        this.assertEditable(l);
        const item = await this.findItem(id, itemId);
        await this.prisma.leafletItem.delete({ where: { id: item.id } });
    }
    async recipients(id, now = new Date()) {
        const l = await this.findAdmin(id);
        const chain = (0, community_price_util_1.normalizeCommunityMerchant)(l.chain);
        if (!chain)
            return { users: 0 };
        let users = 0;
        for await (const batch of (0, leaflet_push_candidates_1.pushCandidatePages)(this.prisma)) {
            for (const u of batch) {
                if (!u.defaultAccountId)
                    continue;
                const chains = await (0, leaflet_push_candidates_1.pushableChains)(this.prisma, u.defaultAccountId, now);
                if (chains?.has(chain))
                    users++;
            }
        }
        return { users };
    }
    async publish(id, adminUserId, now = new Date()) {
        const l = await this.findAdmin(id);
        if (l.status === 'reading') {
            throw new common_1.ConflictException({ message: 'The leaflet is still being read.', code: 'LEAFLET_READING' });
        }
        const chain = (0, community_price_util_1.normalizeCommunityMerchant)(l.chain);
        if (!chain || chain.length > community_promo_service_1.PROMO_MAX_LABEL_LEN)
            this.invalid('A chain is required to publish.', 'CHAIN_REQUIRED');
        if (!l.validFrom || !l.validTo)
            this.invalid('Both validity dates are required to publish.', 'VALIDITY_REQUIRED');
        const today = todayUtc(now);
        if (l.validFrom.getTime() > l.validTo.getTime())
            this.invalid('validFrom is after validTo.', 'VALIDITY_INVALID');
        if (l.validTo.getTime() < today.getTime())
            this.invalid('This leaflet has already ended.', 'VALIDITY_ENDED');
        if (l.items.length === 0)
            this.invalid('There are no items to publish.', 'NO_ITEMS');
        const contributorKey = this.promos.contributorKeyFor(`${adminUserId}:${id}`);
        if (!contributorKey) {
            this.invalid('COMMUNITY_PRICE_SALT is not configured (32+ characters).', 'COMMUNITY_SALT_MISSING');
        }
        const rows = [];
        for (const item of l.items) {
            const name = item.canonicalName?.trim();
            if (!name || name.length > community_promo_service_1.PROMO_MAX_LABEL_LEN)
                continue;
            const price = Math.round(Number(item.promoPrice) * 100) / 100;
            if (!Number.isFinite(price) || price <= 0)
                continue;
            if (!CURRENCY.test(item.currencyCode ?? ''))
                continue;
            const from = item.validFrom ?? l.validFrom;
            const to = item.validTo ?? l.validTo;
            if (from.getTime() > to.getTime() || to.getTime() < today.getTime())
                continue;
            const condition = item.condition?.trim();
            rows.push({
                chain,
                canonicalName: name,
                promoPrice: price,
                currencyCode: item.currencyCode,
                condition: condition && condition.length <= community_promo_service_1.PROMO_MAX_CONDITION_LEN ? condition : null,
                validFrom: from,
                validTo: to,
                contributorKey,
                trusted: true,
                isAdmin: true,
                adminLeafletId: id,
            });
        }
        if (rows.length === 0)
            this.invalid('None of the items can be published.', 'NO_ITEMS');
        const [, created] = await this.prisma.$transaction([
            this.prisma.communityPromoObservation.deleteMany({ where: { adminLeafletId: id } }),
            this.prisma.communityPromoObservation.createMany({ data: rows, skipDuplicates: true }),
            this.prisma.leaflet.update({
                where: { id },
                data: { publishedAt: now, unpublishedAt: null, expiresAt: new Date(l.validTo.getTime() + DAY_MS) },
            }),
        ]);
        this.logger.log(`[Leaflet admin] ${id}: published ${created.count} of ${rows.length} promo(s)`);
        return { ...(await this.findOne(id)), promosWritten: created.count };
    }
    async unpublish(id, now = new Date()) {
        const l = await this.findAdmin(id);
        if (!isLive(l)) {
            throw new common_1.ConflictException({ message: 'The leaflet is not published.', code: 'NOT_PUBLISHED' });
        }
        await this.prisma.leaflet.update({ where: { id }, data: { unpublishedAt: now } });
        return this.findOne(id);
    }
    async stats(days, now = new Date()) {
        const window = Number.isFinite(days) && days >= 1 ? Math.min(Math.floor(days), MAX_STATS_DAYS) : DEFAULT_STATS_DAYS;
        const since = new Date(now.getTime() - window * DAY_MS);
        const { userIds, accountIds } = await this.internalIds();
        const leafletWhere = {
            kind: 'personal',
            createdAt: { gte: since },
            ...(userIds.length > 0 ? { userId: { notIn: userIds } } : {}),
        };
        const logWhere = {
            type: PUSH_TYPE,
            sentAt: { gte: since },
            ...(accountIds.length > 0 ? { accountId: { notIn: accountIds } } : {}),
        };
        const personalLeaflets = await this.prisma.leaflet.count({ where: leafletWhere });
        const sharesWithMatch = await this.prisma.leaflet.count({
            where: { ...leafletWhere, items: { some: { basketName: { not: null } } } },
        });
        const pages = await this.prisma.leaflet.aggregate({
            where: leafletWhere,
            _sum: { pagesRead: true, pagesUnreadable: true, pagesDropped: true },
        });
        const matchesShown = await this.prisma.leafletItem.count({
            where: { basketName: { not: null }, leaflet: leafletWhere },
        });
        const addedToList = await this.prisma.leafletItem.count({
            where: { addedToListAt: { not: null }, leaflet: leafletWhere },
        });
        const pushesSent = await this.prisma.leafletNotificationLog.count({ where: logWhere });
        const pushesOpened = await this.prisma.leafletNotificationLog.count({
            where: { ...logWhere, openedAt: { not: null } },
        });
        return {
            personalLeaflets,
            sharesWithMatch,
            pagesRead: pages._sum.pagesRead ?? 0,
            pagesUnreadable: pages._sum.pagesUnreadable ?? 0,
            pagesDropped: pages._sum.pagesDropped ?? 0,
            matchesShown,
            addedToList,
            pushesSent,
            pushesOpened,
        };
    }
    intEnv(key, fallback) {
        const raw = parseInt(this.config.get(key) ?? '', 10);
        return Number.isFinite(raw) && raw >= 1 ? raw : fallback;
    }
    invalid(message, code) {
        throw new common_1.BadRequestException({ message, code });
    }
    toSource(files) {
        if (!files || files.length === 0)
            this.invalid('Upload leaflet images or one PDF.', 'NO_FILES');
        const pdfs = files.filter((f) => f.mimetype === PDF_MIME);
        if (pdfs.length > 0) {
            if (files.length > 1)
                this.invalid('Upload either images or exactly one PDF.', 'MIXED_FILES');
            return { kind: 'pdf', buffer: pdfs[0].buffer };
        }
        if (files.some((f) => !IMAGE_MIME.test(f.mimetype))) {
            this.invalid('Only PNG, JPEG or WebP images, or one PDF.', 'UNSUPPORTED_FILE');
        }
        return { kind: 'images', files };
    }
    async readOne(leafletId, pageNo, imageBase64, mimeType, currency) {
        let read;
        try {
            read = await this.reader.readPage(imageBase64, mimeType, [], currency);
        }
        catch (err) {
            this.logger.warn(`[Leaflet admin] page read failed for ${leafletId}: ${err instanceof Error ? err.message : err}`);
            read = { readable: false, chain: null, validFrom: null, validTo: null, items: [] };
        }
        if (!read.readable) {
            await this.prisma.leaflet.update({ where: { id: leafletId }, data: { pagesUnreadable: { increment: 1 } } });
            return;
        }
        if (read.items.length > 0) {
            await this.prisma.leafletItem.createMany({
                data: read.items.map((item) => ({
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
                    basketName: null,
                    usualPrice: null,
                })),
            });
        }
        const current = await this.prisma.leaflet.findUnique({ where: { id: leafletId } });
        const header = {};
        const chain = (0, community_price_util_1.normalizeCommunityMerchant)(read.chain);
        if (!current?.chain && chain)
            header.chain = chain;
        if (!current?.validFrom && read.validFrom)
            header.validFrom = ymdToDate(read.validFrom);
        if (!current?.validTo && read.validTo)
            header.validTo = ymdToDate(read.validTo);
        if (!current?.currencyCode && read.items[0])
            header.currencyCode = read.items[0].currencyCode;
        await this.prisma.leaflet.update({ where: { id: leafletId }, data: { ...header, pagesRead: { increment: 1 } } });
    }
    async findAdmin(id) {
        const l = await this.prisma.leaflet.findFirst({
            where: { id, kind: 'admin' },
            include: { items: { orderBy: [{ page: 'asc' }, { name: 'asc' }] } },
        });
        if (!l)
            throw new common_1.NotFoundException('Leaflet not found');
        await this.expireStaleRead(l);
        return l;
    }
    async expireStaleRead(l) {
        if (l.status !== 'reading')
            return;
        const lastProgress = this.activeReads.get(l.id) ?? l.createdAt.getTime();
        if (Date.now() - lastProgress <= exports.STALE_READ_MS)
            return;
        await this.prisma.leaflet.updateMany({ where: { id: l.id, status: 'reading' }, data: { status: 'failed' } });
        l.status = 'failed';
        this.logger.warn(`[Leaflet admin] ${l.id}: read made no progress for 30 min (API restarted?) — marked failed`);
    }
    async findItem(leafletId, itemId) {
        const item = await this.prisma.leafletItem.findFirst({ where: { id: itemId, leafletId } });
        if (!item)
            throw new common_1.NotFoundException('Leaflet item not found');
        return item;
    }
    assertEditable(l) {
        if (isLive(l)) {
            throw new common_1.ConflictException({
                message: 'Unpublish the leaflet before editing it; publishing again replaces its promos.',
                code: 'LEAFLET_PUBLISHED',
            });
        }
    }
    async internalIds() {
        const emails = (0, admin_emails_util_1.parseAdminEmails)();
        if (emails.length === 0)
            return { userIds: [], accountIds: [] };
        const users = await this.prisma.user.findMany({
            where: { email: { in: emails, mode: 'insensitive' } },
            select: { id: true, defaultAccountId: true },
        });
        if (users.length === 0)
            return { userIds: [], accountIds: [] };
        const userIds = users.map((u) => u.id);
        const owned = await this.prisma.account.findMany({ where: { ownerId: { in: userIds } }, select: { id: true } });
        const accountIds = new Set(owned.map((a) => a.id));
        for (const u of users)
            if (u.defaultAccountId)
                accountIds.add(u.defaultAccountId);
        return { userIds, accountIds: [...accountIds] };
    }
    toSummary(l, itemCount) {
        return {
            id: l.id,
            chain: l.chain,
            validFrom: dateToYmd(l.validFrom),
            validTo: dateToYmd(l.validTo),
            currencyCode: l.currencyCode,
            status: l.status,
            pagesRead: l.pagesRead,
            pagesUnreadable: l.pagesUnreadable,
            pagesDropped: l.pagesDropped,
            itemCount,
            publishedAt: iso(l.publishedAt),
            unpublishedAt: iso(l.unpublishedAt),
            createdAt: l.createdAt.toISOString(),
        };
    }
    toItem(i) {
        return {
            id: i.id,
            page: i.page,
            name: i.name,
            canonicalName: i.canonicalName,
            promoPrice: Number(i.promoPrice),
            regularPrice: num(i.regularPrice),
            currencyCode: i.currencyCode,
            condition: i.condition,
            validFrom: dateToYmd(i.validFrom),
            validTo: dateToYmd(i.validTo),
        };
    }
};
exports.LeafletsAdminService = LeafletsAdminService;
exports.LeafletsAdminService = LeafletsAdminService = LeafletsAdminService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        config_1.ConfigService,
        leaflet_reader_service_1.LeafletReaderService,
        receipt_pdf_service_1.ReceiptPdfService,
        community_promo_service_1.CommunityPromoService])
], LeafletsAdminService);
//# sourceMappingURL=leaflets-admin.service.js.map