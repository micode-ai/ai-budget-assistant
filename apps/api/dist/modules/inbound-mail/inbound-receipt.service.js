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
var InboundReceiptService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.InboundReceiptService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const receipt_duplicate_service_1 = require("../expenses/receipt-duplicate.service");
const inbound_mail_address_service_1 = require("./inbound-mail-address.service");
const inbound_receipt_processor_service_1 = require("./inbound-receipt-processor.service");
const dto_1 = require("./dto");
const inbound_mail_config_1 = require("./inbound-mail.config");
const inbound_mail_util_1 = require("./inbound-mail.util");
const HANDLED_STATUSES = ['duplicate', 'not_a_receipt', 'quota_exceeded', 'unsupported', 'failed'];
const RETRYABLE_STATUSES = ['quota_exceeded', 'failed'];
let InboundReceiptService = InboundReceiptService_1 = class InboundReceiptService {
    constructor(prisma, cache, config, addresses, processor, duplicates) {
        this.prisma = prisma;
        this.cache = cache;
        this.config = config;
        this.addresses = addresses;
        this.processor = processor;
        this.duplicates = duplicates;
        this.logger = new common_1.Logger(InboundReceiptService_1.name);
    }
    async ingest(raw) {
        if (!(0, inbound_mail_config_1.isInboundMailEnabled)(this.config))
            throw new common_1.NotFoundException();
        const parsed = dto_1.HandoffPayloadSchema.safeParse(raw);
        if (!parsed.success)
            throw new common_1.BadRequestException('Invalid handoff payload');
        const payload = parsed.data;
        const active = await this.addresses.resolveActive(payload.token);
        if (!active)
            throw new common_1.NotFoundException();
        const keys = (0, inbound_mail_address_service_1.tokenCapKeys)(active.token);
        try {
            const [hourly, daily] = await Promise.all([
                this.cache.incrementWindow(keys.hourly, 3_600_000),
                this.cache.incrementWindow(keys.daily, 86_400_000),
            ]);
            if (hourly > inbound_mail_config_1.TOKEN_HOURLY_MAX || daily > inbound_mail_config_1.TOKEN_DAILY_MAX) {
                throw new common_1.HttpException('Per-address limit reached', common_1.HttpStatus.TOO_MANY_REQUESTS);
            }
        }
        catch (err) {
            if (err instanceof common_1.HttpException)
                throw err;
            this.logger.error(`ingest cap check failed (token ${(0, inbound_mail_util_1.tokenLogId)(active.token)}): ${err.message}`);
            throw new common_1.ServiceUnavailableException();
        }
        const now = Date.now();
        const base = {
            userId: active.userId,
            accountId: active.targetAccountId,
            messageIdHash: payload.messageIdHash,
            fromAddress: payload.fromAddress.slice(0, 320),
            subject: payload.subject ? payload.subject.slice(0, 200) : null,
            authSpf: payload.auth.spf.slice(0, 32),
            authDkim: payload.auth.dkim.join(',').slice(0, 200),
            authDmarc: payload.auth.dmarc.slice(0, 32),
            ignoredAttachmentCount: payload.ignoredAttachmentCount,
        };
        let data;
        let unsupported = false;
        if (payload.kind === 'forwarding_verification') {
            if (!payload.verificationCode)
                throw new common_1.BadRequestException('Missing verification code');
            data = {
                ...base,
                kind: 'forwarding_verification',
                verificationCode: payload.verificationCode,
                expiresAt: new Date(now + inbound_mail_config_1.VERIFICATION_RETENTION_MS),
            };
        }
        else {
            const doc = this.validateDocument(payload.document);
            const expiresAt = new Date(now + (active.accountTier >= 1 ? inbound_mail_config_1.TIER1_RECEIPT_RETENTION_MS : inbound_mail_config_1.RECEIPT_RETENTION_MS));
            if (!doc) {
                unsupported = true;
                data = { ...base, kind: 'receipt', status: 'unsupported', expiresAt };
            }
            else {
                data = { ...base, kind: 'receipt', expiresAt, ...doc };
                data.messageIdHash = (0, inbound_mail_util_1.inboundDedupKey)(payload.messageIdHash, doc.contentHash);
            }
        }
        let id;
        try {
            const row = await this.prisma.inboundReceipt.create({ data: data, select: { id: true } });
            id = row.id;
        }
        catch (err) {
            if (err.code === 'P2002')
                throw new common_1.ConflictException('Duplicate message');
            throw err;
        }
        if (payload.kind === 'forwarding_verification') {
            await this.prisma.inboundReceipt.deleteMany({
                where: { userId: active.userId, kind: 'forwarding_verification', id: { not: id } },
            });
        }
        if (unsupported)
            throw new common_1.UnprocessableEntityException({ id, message: 'No usable content' });
        void this.processor.process(id).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'InboundReceiptService.process'));
        return { id };
    }
    validateDocument(document) {
        if (!document)
            return null;
        if (document.kind === 'text') {
            const text = (document.text ?? '').slice(0, inbound_mail_config_1.MAX_TEXT_CHARS);
            if (text.trim().length === 0)
                return null;
            return {
                documentKind: 'text',
                documentMime: 'text/plain',
                documentText: text,
                contentHash: (0, inbound_mail_util_1.textContentHash)(text),
            };
        }
        const base64 = (document.base64 ?? '').replace(/\s/g, '');
        if (!base64)
            return null;
        const bytes = Buffer.from(base64, 'base64');
        const sniffed = (0, inbound_mail_util_1.sniffDocument)(bytes);
        if (!sniffed)
            return null;
        const cap = sniffed.kind === 'pdf' ? inbound_mail_config_1.MAX_PDF_BYTES : inbound_mail_config_1.MAX_IMAGE_BYTES;
        if (bytes.length > cap)
            return null;
        return {
            documentKind: sniffed.kind,
            documentMime: sniffed.mimeType,
            document: bytes,
            contentHash: (0, receipt_duplicate_service_1.receiptFingerprint)(base64),
        };
    }
    async list(accountId, userId, status) {
        const rows = await this.prisma.inboundReceipt.findMany({
            where: {
                userId,
                accountId,
                kind: 'receipt',
                status: status === 'pending' ? 'pending' : { in: HANDLED_STATUSES },
            },
            orderBy: { createdAt: 'desc' },
            take: 200,
            select: this.listSelect(),
        });
        return rows.map((r) => this.toListItem(r));
    }
    async countPending(accountId, userId) {
        const pending = await this.prisma.inboundReceipt.count({
            where: { userId, accountId, kind: 'receipt', status: 'pending' },
        });
        return { pending };
    }
    async detail(accountId, userId, id) {
        const row = await this.findOwned(accountId, userId, id);
        const extraction = (row.extraction ?? null);
        return {
            ...this.toListItem(row),
            extraction,
            possibleDuplicate: extraction ? await this.recomputeDuplicate(accountId, extraction) : null,
            hasDocument: row.document != null || (row.documentText ?? null) !== null,
            documentMimeType: row.documentMime,
            expenseId: row.expenseId,
            senderVerified: (row.authDmarc ?? '').toLowerCase() === 'pass',
        };
    }
    async document(accountId, userId, id) {
        const row = await this.findOwned(accountId, userId, id);
        if (row.document) {
            return { mimeType: row.documentMime ?? 'application/octet-stream', body: Buffer.from(row.document) };
        }
        if (row.documentText)
            return { mimeType: 'text/plain; charset=utf-8', body: Buffer.from(row.documentText, 'utf8') };
        throw new common_1.GoneException('The document is no longer stored');
    }
    async confirm(accountId, userId, id, expenseRef) {
        const row = await this.findOwned(accountId, userId, id);
        if (row.status === 'confirmed')
            return;
        if (row.status !== 'pending')
            throw new common_1.ConflictException('This item is not awaiting confirmation');
        const expense = await this.prisma.expense.findFirst({
            where: { accountId, isDeleted: false, OR: [{ id: expenseRef }, { clientId: expenseRef }] },
            select: { id: true },
        });
        if (!expense)
            throw new common_1.NotFoundException('Expense not found');
        const linked = await this.prisma.inboundReceipt.findFirst({
            where: { expenseId: expense.id, id: { not: id } },
            select: { id: true },
        });
        if (linked)
            throw new common_1.ConflictException('This expense is already linked to another e-receipt');
        await this.prisma.inboundReceipt.updateMany({
            where: { id, userId, accountId, status: 'pending' },
            data: { status: 'confirmed', expenseId: expense.id, document: null, documentText: null },
        });
    }
    async dismiss(accountId, userId, id) {
        const row = await this.findOwned(accountId, userId, id);
        if (row.status === 'dismissed' || row.status === 'confirmed')
            return;
        await this.prisma.inboundReceipt.updateMany({
            where: { id, userId, accountId, status: { not: 'confirmed' } },
            data: { status: 'dismissed', document: null, documentText: null },
        });
    }
    async retry(accountId, userId, id) {
        const row = await this.findOwned(accountId, userId, id);
        if (!RETRYABLE_STATUSES.includes(row.status))
            throw new common_1.ConflictException('This item cannot be retried');
        const hasContent = row.document != null || (row.documentText ?? null) !== null;
        if (!hasContent)
            throw new common_1.GoneException('The document is no longer stored');
        const claimed = await this.prisma.inboundReceipt.updateMany({
            where: { id, userId, accountId, status: { in: RETRYABLE_STATUSES } },
            data: { status: 'received', attempts: 0, errorCode: null },
        });
        if (claimed.count === 0)
            throw new common_1.ConflictException('This item cannot be retried');
        await this.processor.process(id, { prepaid: true });
        return this.detail(accountId, userId, id);
    }
    async findOwned(accountId, userId, id) {
        const row = await this.prisma.inboundReceipt.findFirst({ where: { id, userId, accountId } });
        if (!row)
            throw new common_1.NotFoundException('Inbound receipt not found');
        return row;
    }
    async recomputeDuplicate(accountId, extraction) {
        const fingerprint = typeof extraction.fingerprint === 'string' ? extraction.fingerprint : '';
        const byFile = fingerprint ? await this.duplicates.findByFingerprint(accountId, fingerprint) : null;
        if (byFile)
            return byFile;
        return this.duplicates.findLikely(accountId, {
            merchant: extraction.merchant ?? null,
            description: extraction.description ?? null,
            amount: Number(extraction.amount ?? 0),
            currencyCode: String(extraction.currencyCode ?? ''),
            date: extraction.date ?? null,
        });
    }
    listSelect() {
        return {
            id: true,
            status: true,
            kind: true,
            fromAddress: true,
            subject: true,
            documentKind: true,
            documentMime: true,
            extraction: true,
            verificationCode: true,
            expenseId: true,
            errorCode: true,
            createdAt: true,
            expiresAt: true,
        };
    }
    toListItem(row) {
        const extraction = (row.extraction ?? null);
        const at = row.fromAddress.lastIndexOf('@');
        return {
            id: row.id,
            status: row.status,
            kind: row.kind,
            fromAddress: row.fromAddress,
            fromDomain: at >= 0 ? row.fromAddress.slice(at + 1).toLowerCase() : row.fromAddress.toLowerCase(),
            subject: row.subject,
            total: extraction && extraction.amount != null ? Number(extraction.amount) : null,
            currencyCode: extraction ? (extraction.currencyCode ?? null) : null,
            merchant: extraction ? (extraction.merchant ?? null) : null,
            date: extraction ? (extraction.date ?? null) : null,
            documentKind: row.documentKind ?? null,
            errorCode: row.errorCode,
            verificationCode: row.verificationCode,
            createdAt: row.createdAt.toISOString(),
            expiresAt: row.expiresAt.toISOString(),
        };
    }
};
exports.InboundReceiptService = InboundReceiptService;
exports.InboundReceiptService = InboundReceiptService = InboundReceiptService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService,
        config_1.ConfigService,
        inbound_mail_address_service_1.InboundMailAddressService,
        inbound_receipt_processor_service_1.InboundReceiptProcessorService,
        receipt_duplicate_service_1.ReceiptDuplicateService])
], InboundReceiptService);
//# sourceMappingURL=inbound-receipt.service.js.map