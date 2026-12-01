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
var InboundReceiptProcessorService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.InboundReceiptProcessorService = exports.INBOUND_OCR_COST_UNITS = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const notifications_service_1 = require("../notifications/notifications.service");
const usage_tracking_service_1 = require("../subscriptions/usage-tracking.service");
const ocr_service_1 = require("../ai/services/ocr.service");
const receipt_duplicate_service_1 = require("../expenses/receipt-duplicate.service");
const inbound_mail_push_1 = require("./inbound-mail-push");
const inbound_mail_config_1 = require("./inbound-mail.config");
const inbound_mail_util_1 = require("./inbound-mail.util");
const NO_ATTEST = { attest: false };
exports.INBOUND_OCR_COST_UNITS = 2.0;
let InboundReceiptProcessorService = InboundReceiptProcessorService_1 = class InboundReceiptProcessorService {
    constructor(prisma, cache, config, notifications, subscriptions, ocr, duplicates) {
        this.prisma = prisma;
        this.cache = cache;
        this.config = config;
        this.notifications = notifications;
        this.subscriptions = subscriptions;
        this.ocr = ocr;
        this.duplicates = duplicates;
        this.logger = new common_1.Logger(InboundReceiptProcessorService_1.name);
    }
    async process(id, options = {}) {
        if (!(0, inbound_mail_config_1.isInboundMailEnabled)(this.config))
            return;
        const claim = await this.prisma.inboundReceipt.updateMany({
            where: {
                id,
                OR: [
                    { status: 'received' },
                    { status: 'processing', updatedAt: { lt: new Date(Date.now() - inbound_mail_config_1.STUCK_AFTER_MS) } },
                ],
            },
            data: { status: 'processing', attempts: { increment: 1 } },
        });
        if (claim.count === 0)
            return;
        const row = await this.prisma.inboundReceipt.findUnique({ where: { id } });
        if (!row)
            return;
        try {
            const account = await this.prisma.account.findUnique({
                where: { id: row.accountId },
                select: { encryptionTier: true },
            });
            if (!account || account.encryptionTier >= 2) {
                await this.finish(id, 'failed', { errorCode: 'E2EE_UNSUPPORTED', clearDocument: true });
                return;
            }
            if (row.kind === 'forwarding_verification') {
                await this.finish(id, 'pending');
                await this.pushSafely(row.userId, {
                    title: inbound_mail_push_1.inboundMailPush.verificationTitle(),
                    body: inbound_mail_push_1.inboundMailPush.verificationBody(),
                    id,
                });
                return;
            }
            if (row.contentHash && (await this.isDuplicate(row.userId, row.accountId, id, row.contentHash))) {
                await this.finish(id, 'duplicate', { clearDocument: true });
                return;
            }
            if (row.documentKind === 'text' && !(0, inbound_mail_util_1.looksLikeReceiptText)(row.documentText ?? '')) {
                await this.finish(id, 'not_a_receipt', { clearDocument: true });
                return;
            }
            let charged = !!options.prepaid;
            if (!options.prepaid) {
                try {
                    await this.subscriptions.trackAiUsage(row.userId, 'ocr', exports.INBOUND_OCR_COST_UNITS, row.accountId);
                }
                catch (err) {
                    if (err instanceof common_1.ForbiddenException) {
                        await this.finish(id, 'quota_exceeded', { errorCode: 'QUOTA_EXCEEDED' });
                        if (await this.cache.setIfAbsent(`inmail:quotapush:${row.userId}`, inbound_mail_config_1.QUOTA_PUSH_THROTTLE_SEC)) {
                            await this.pushSafely(row.userId, {
                                title: inbound_mail_push_1.inboundMailPush.quotaTitle(),
                                body: inbound_mail_push_1.inboundMailPush.quotaBody(),
                                id,
                            });
                        }
                        return;
                    }
                    throw err;
                }
                charged = true;
            }
            const extraction = await this.extract(row);
            if (!extraction || !(extraction.amount > 0)) {
                if (charged)
                    await this.refundSafely(row.userId, row.accountId);
                await this.finish(id, 'not_a_receipt', { clearDocument: true });
                return;
            }
            const { possibleDuplicate: _ignored, scanAttestation: _att, ...stored } = extraction;
            void _ignored;
            void _att;
            await this.finish(id, 'pending', { extraction: stored });
            await this.pushPendingThrottled(row.userId, id);
        }
        catch (err) {
            this.logger.warn(`process ${id} failed: ${err instanceof Error ? err.message : String(err)}`);
            await this.finish(id, 'failed', { errorCode: 'EXTRACTION_FAILED' }).catch(() => undefined);
        }
    }
    async extract(row) {
        const hint = `Source: forwarded e-mail from ${(0, inbound_mail_util_1.senderDomain)(row.fromAddress)}`;
        if (row.documentKind === 'text') {
            if (!row.documentText)
                return null;
            return this.ocr.parseReceiptText(row.documentText, row.userId, row.accountId, hint, {
                logTag: 'Email',
                scanOptions: NO_ATTEST,
            });
        }
        if (!row.document)
            return null;
        const base64 = Buffer.from(row.document).toString('base64');
        if (row.documentKind === 'pdf') {
            return this.ocr.parseReceiptPdf(base64, row.userId, row.accountId, hint, NO_ATTEST);
        }
        if (row.documentKind === 'image') {
            const mime = row.documentMime ?? 'image/jpeg';
            return this.ocr.parseReceipt(base64, row.userId, row.accountId, hint, `data:${mime};base64,${base64}`, NO_ATTEST);
        }
        return null;
    }
    async isDuplicate(userId, accountId, id, contentHash) {
        const sameMail = await this.prisma.inboundReceipt.findFirst({
            where: { userId, contentHash, id: { not: id }, status: { in: ['pending', 'confirmed'] } },
            select: { id: true },
        });
        if (sameMail)
            return true;
        return (await this.duplicates.findByFingerprint(accountId, contentHash)) !== null;
    }
    async finish(id, status, extra = {}) {
        await this.prisma.inboundReceipt.updateMany({
            where: { id, status: 'processing' },
            data: {
                status,
                ...(extra.errorCode !== undefined ? { errorCode: extra.errorCode } : {}),
                ...(extra.extraction !== undefined ? { extraction: extra.extraction } : {}),
                ...(extra.clearDocument ? { document: null, documentText: null } : {}),
            },
        });
    }
    async refundSafely(userId, accountId) {
        try {
            await this.subscriptions.refundAiUsage(userId, 'ocr', exports.INBOUND_OCR_COST_UNITS, accountId);
        }
        catch (err) {
            this.logger.warn(`quota refund failed: ${err instanceof Error ? err.message : String(err)}`);
        }
    }
    async pushPendingThrottled(userId, id) {
        if (!(await this.cache.setIfAbsent(`inmail:push:${userId}`, inbound_mail_config_1.PUSH_THROTTLE_SEC)))
            return;
        const pending = await this.prisma.inboundReceipt.count({ where: { userId, kind: 'receipt', status: 'pending' } });
        await this.pushSafely(userId, {
            title: inbound_mail_push_1.inboundMailPush.receiptsTitle(pending),
            body: inbound_mail_push_1.inboundMailPush.receiptsBody(),
            id: pending === 1 ? id : undefined,
        });
    }
    async pushSafely(userId, push) {
        try {
            await this.notifications.sendToUser(userId, push.title, push.body, push.id ? { inboundReceiptId: push.id } : {}, 'inbound_receipt');
        }
        catch (err) {
            this.logger.warn(`push failed: ${err instanceof Error ? err.message : String(err)}`);
        }
    }
};
exports.InboundReceiptProcessorService = InboundReceiptProcessorService;
exports.InboundReceiptProcessorService = InboundReceiptProcessorService = InboundReceiptProcessorService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService,
        config_1.ConfigService,
        notifications_service_1.NotificationsService,
        usage_tracking_service_1.UsageTrackingService,
        ocr_service_1.OcrService,
        receipt_duplicate_service_1.ReceiptDuplicateService])
], InboundReceiptProcessorService);
//# sourceMappingURL=inbound-receipt-processor.service.js.map