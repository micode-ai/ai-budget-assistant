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
var ReceiptRescanService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReceiptRescanService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../../database/prisma.service");
const cache_service_1 = require("../../../common/cache/cache.service");
const fire_and_forget_1 = require("../../../common/utils/fire-and-forget");
const community_price_service_1 = require("../../community-prices/community-price.service");
const ocr_service_1 = require("./ocr.service");
const RESCAN_WINDOW_DAYS = 14;
const PER_USER_RUN_CAP = 6;
const DONE_TTL_SEC = 15 * 86_400;
const LAST_RUN_TTL_SEC = 7 * 86_400;
const DAY_MS = 86_400_000;
const LAST_RUN_KEY = 'cp:rescan:last';
const RUNNING_KEY = 'cp:rescan:running';
const RETRYABLE = new Set(['rate_limited', 'failed', 'ocr_failed']);
let ReceiptRescanService = ReceiptRescanService_1 = class ReceiptRescanService {
    constructor(prisma, cache, ocr, communityPrices) {
        this.prisma = prisma;
        this.cache = cache;
        this.ocr = ocr;
        this.communityPrices = communityPrices;
        this.logger = new common_1.Logger(ReceiptRescanService_1.name);
    }
    async lastReport() {
        return this.cache.get(LAST_RUN_KEY);
    }
    async start(filter) {
        if (!(await this.cache.setIfAbsent(RUNNING_KEY, 60 * 60))) {
            return { started: false, alreadyRunning: true, candidates: 0 };
        }
        const candidates = await this.findCandidates(filter.emails);
        void this.run(candidates, !!filter.dryRun)
            .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ReceiptRescanService.run'))
            .finally(() => this.cache.del(RUNNING_KEY).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ReceiptRescanService.unlock')));
        return { started: true, candidates: candidates.length };
    }
    async findCandidates(emails) {
        const since = new Date(Date.now() - RESCAN_WINDOW_DAYS * DAY_MS);
        const wanted = (emails ?? []).map((e) => e.trim().toLowerCase()).filter(Boolean);
        const rows = await this.prisma.expense.findMany({
            where: {
                isDeleted: false,
                receiptImage: { not: null },
                date: { gte: since },
                account: { encryptionEnabled: false },
                user: {
                    contributeCommunityPrices: true,
                    ...(wanted.length > 0 ? { email: { in: wanted, mode: 'insensitive' } } : {}),
                },
            },
            select: { id: true, accountId: true, userId: true, receiptMimeType: true, user: { select: { email: true } } },
            orderBy: { date: 'desc' },
        });
        const pending = [];
        for (const r of rows) {
            if (!(await this.cache.get(this.doneKey(r.id))))
                pending.push(r);
        }
        return pending;
    }
    async run(candidates, dryRun) {
        const report = {
            startedAt: new Date().toISOString(),
            finishedAt: null,
            dryRun,
            candidates: candidates.length,
            outcomes: {},
            perUser: {},
        };
        const count = (email, outcome) => {
            report.outcomes[outcome] = (report.outcomes[outcome] ?? 0) + 1;
            const u = (report.perUser[email] ??= {});
            u[outcome] = (u[outcome] ?? 0) + 1;
        };
        const contributedBy = new Map();
        const stopped = new Set();
        for (const c of candidates) {
            const email = c.user?.email ?? c.userId;
            if (dryRun) {
                count(email, 'candidate');
                continue;
            }
            if (stopped.has(c.userId)) {
                count(email, 'deferred');
                continue;
            }
            const mime = c.receiptMimeType ?? 'image/jpeg';
            if (!mime.startsWith('image/')) {
                count(email, 'not_image');
                await this.markDone(c.id);
                continue;
            }
            const outcome = await this.rescanOne(c.id, c.accountId, c.userId, mime);
            count(email, outcome);
            if (!RETRYABLE.has(outcome))
                await this.markDone(c.id);
            if (outcome === 'contributed') {
                const n = (contributedBy.get(c.userId) ?? 0) + 1;
                contributedBy.set(c.userId, n);
                if (n >= PER_USER_RUN_CAP)
                    stopped.add(c.userId);
            }
            if (outcome === 'rate_limited')
                stopped.add(c.userId);
            await this.cache.set(LAST_RUN_KEY, report, LAST_RUN_TTL_SEC);
        }
        report.finishedAt = new Date().toISOString();
        await this.cache.set(LAST_RUN_KEY, report, LAST_RUN_TTL_SEC);
        this.logger.log(`[ReceiptRescan] done: ${JSON.stringify(report.outcomes)}`);
    }
    async rescanOne(expenseId, accountId, userId, mime) {
        const row = await this.prisma.expense.findUnique({
            where: { id: expenseId },
            select: {
                receiptImage: true,
                receiptParts: { select: { image: true, mimeType: true }, orderBy: { index: 'asc' } },
            },
        });
        if (!row?.receiptImage)
            return 'no_expense';
        const base64 = Buffer.from(row.receiptImage).toString('base64');
        const extra = row.receiptParts ?? [];
        let receipt;
        try {
            receipt =
                extra.length > 0
                    ? await this.ocr.parseReceiptParts([
                        { imageBase64: base64, mimeType: mime },
                        ...extra.map((p) => ({ imageBase64: Buffer.from(p.image).toString('base64'), mimeType: p.mimeType })),
                    ], userId, accountId)
                    : await this.ocr.parseReceipt(base64, userId, accountId, undefined, `data:${mime};base64,${base64}`);
        }
        catch (e) {
            this.logger.warn(`[ReceiptRescan] OCR failed for ${expenseId}: ${e instanceof Error ? e.message : String(e)}`);
            return 'ocr_failed';
        }
        if (!receipt.scanAttestation)
            return 'not_attested';
        const lines = (receipt.receiptItems ?? []).map((i) => ({
            canonicalName: i.canonicalName,
            quantity: Number(i.quantity) > 0 ? Number(i.quantity) : 1,
            totalPrice: Number(i.totalPrice),
        }));
        return this.communityPrices.contributeRescannedReceipt(accountId, userId, expenseId, receipt.scanAttestation, lines);
    }
    doneKey(expenseId) {
        return `cp:rescan:done:${expenseId}`;
    }
    markDone(expenseId) {
        return this.cache.set(this.doneKey(expenseId), true, DONE_TTL_SEC);
    }
};
exports.ReceiptRescanService = ReceiptRescanService;
exports.ReceiptRescanService = ReceiptRescanService = ReceiptRescanService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService,
        ocr_service_1.OcrService,
        community_price_service_1.CommunityPriceService])
], ReceiptRescanService);
//# sourceMappingURL=receipt-rescan.service.js.map