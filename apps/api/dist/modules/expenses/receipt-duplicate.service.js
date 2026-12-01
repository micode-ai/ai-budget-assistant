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
var ReceiptDuplicateService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReceiptDuplicateService = exports.RECEIPT_MERGEABLE_SOURCES = exports.RECEIPT_FINGERPRINT_PATTERN = void 0;
exports.receiptFingerprint = receiptFingerprint;
exports.receiptFingerprintParts = receiptFingerprintParts;
exports.receiptMergeCandidate = receiptMergeCandidate;
exports.pickLikelyDuplicate = pickLikelyDuplicate;
const common_1 = require("@nestjs/common");
const crypto_1 = require("crypto");
const prisma_service_1 = require("../../database/prisma.service");
const anomaly_helpers_util_1 = require("../anomaly/anomaly-helpers.util");
const shared_messages_1 = require("../../common/bot-i18n/shared-messages");
function receiptFingerprint(base64) {
    return (0, crypto_1.createHash)('sha256').update((base64 ?? '').replace(/\s/g, '')).digest('hex');
}
function receiptFingerprintParts(parts) {
    return receiptFingerprint((parts ?? []).join(''));
}
exports.RECEIPT_FINGERPRINT_PATTERN = /^[0-9a-f]{64}$/;
const BANK_SOURCES = new Set(['notification', 'import']);
exports.RECEIPT_MERGEABLE_SOURCES = ['notification', 'import', 'manual', 'voice', 'telegram', 'whatsapp', 'slack'];
const MERGEABLE = new Set(exports.RECEIPT_MERGEABLE_SOURCES);
function receiptMergeCandidate(match) {
    if (!match || match.kind !== 'likely' || !MERGEABLE.has(match.source ?? ''))
        return undefined;
    return { id: match.expenseId, what: (0, shared_messages_1.describeDuplicate)(match) };
}
function toMatch(kind, row, amountOnly = false) {
    return {
        kind,
        expenseId: row.id,
        clientId: row.clientId,
        merchant: row.merchant,
        description: row.description,
        amount: Number(row.amount),
        currencyCode: row.currencyCode,
        date: row.date.toISOString(),
        source: (row.source ?? null),
        ...(amountOnly && { amountOnly: true }),
    };
}
function pickLikelyDuplicate(receipt, candidates) {
    const label = (0, anomaly_helpers_util_1.expensePayee)(receipt);
    const hit = label ? candidates.find((c) => (0, anomaly_helpers_util_1.expensePayee)(c) === label) : undefined;
    if (hit)
        return toMatch('likely', hit);
    const bank = candidates.filter((c) => BANK_SOURCES.has(c.source ?? ''));
    const loosePool = candidates.filter((c) => BANK_SOURCES.has(c.source ?? '') || (0, anomaly_helpers_util_1.isUserEnteredSource)(c.source));
    const loose = label ? loosePool.find((c) => (0, anomaly_helpers_util_1.payeesLooselyMatch)(label, (0, anomaly_helpers_util_1.expensePayee)(c))) : undefined;
    if (loose)
        return toMatch('likely', loose);
    return bank.length === 1 ? toMatch('likely', bank[0], true) : null;
}
const SELECT = {
    id: true,
    clientId: true,
    merchant: true,
    description: true,
    amount: true,
    currencyCode: true,
    date: true,
    source: true,
};
let ReceiptDuplicateService = ReceiptDuplicateService_1 = class ReceiptDuplicateService {
    constructor(prisma) {
        this.prisma = prisma;
        this.logger = new common_1.Logger(ReceiptDuplicateService_1.name);
    }
    async findByFingerprint(accountId, fingerprint) {
        if (!exports.RECEIPT_FINGERPRINT_PATTERN.test(fingerprint ?? ''))
            return null;
        try {
            const row = await this.prisma.expense.findFirst({
                where: { accountId, isDeleted: false, receiptFingerprint: fingerprint },
                orderBy: { createdAt: 'desc' },
                select: SELECT,
            });
            return row ? toMatch('exact', row) : null;
        }
        catch (error) {
            this.logger.warn(`[ReceiptDuplicate] fingerprint lookup failed: ${error}`);
            return null;
        }
    }
    async findLikely(accountId, receipt) {
        if (!receipt.date || !(receipt.amount > 0) || !receipt.currencyCode)
            return null;
        const date = new Date(receipt.date);
        if (Number.isNaN(date.getTime()))
            return null;
        try {
            const candidates = await this.prisma.expense.findMany({
                where: {
                    accountId,
                    isDeleted: false,
                    amount: receipt.amount,
                    currencyCode: receipt.currencyCode,
                    date: { gte: new Date(date.getTime() - anomaly_helpers_util_1.DAY_MS), lte: new Date(date.getTime() + anomaly_helpers_util_1.DAY_MS) },
                },
                orderBy: { createdAt: 'desc' },
                take: 20,
                select: SELECT,
            });
            return pickLikelyDuplicate(receipt, candidates);
        }
        catch (error) {
            this.logger.warn(`[ReceiptDuplicate] likely lookup failed: ${error}`);
            return null;
        }
    }
};
exports.ReceiptDuplicateService = ReceiptDuplicateService;
exports.ReceiptDuplicateService = ReceiptDuplicateService = ReceiptDuplicateService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], ReceiptDuplicateService);
//# sourceMappingURL=receipt-duplicate.service.js.map