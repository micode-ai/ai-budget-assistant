"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OCR_COST_PER_PART = exports.RECEIPT_BUSY_TTL_SEC = exports.MAX_BOT_PART_BYTES = exports.MAX_BOT_PARTS = void 0;
exports.pendingPointerKey = pendingPointerKey;
exports.base64ByteLength = base64ByteLength;
exports.appendPart = appendPart;
exports.canBePart = canBePart;
exports.withReceiptLock = withReceiptLock;
exports.continueReceiptWithPart = continueReceiptWithPart;
exports.partRefusalMessage = partRefusalMessage;
const common_1 = require("@nestjs/common");
const sanitize_1 = require("../modules/ai/utils/sanitize");
exports.MAX_BOT_PARTS = 4;
exports.MAX_BOT_PART_BYTES = 1_572_864;
function pendingPointerKey(prefix, chatId, userId) {
    return `${prefix}:receipt-latest:${chatId}:${userId}`;
}
function base64ByteLength(base64) {
    return Buffer.byteLength(base64, 'base64');
}
async function appendPart(cache, receiptKey, part, ttlSec) {
    const data = await cache.get(receiptKey);
    if (!data)
        return 'expired';
    const parts = data.parts ?? [];
    if (parts.length >= exports.MAX_BOT_PARTS)
        return 'full';
    if (base64ByteLength(part.imageBase64) > exports.MAX_BOT_PART_BYTES)
        return 'too_large';
    data.parts = [...parts, part];
    await cache.set(receiptKey, data, ttlSec);
    return 'ok';
}
function canBePart(base64, mimeType) {
    return sanitize_1.RECEIPT_PART_MIME_TYPES.includes(mimeType.toLowerCase()) && base64ByteLength(base64) <= exports.MAX_BOT_PART_BYTES;
}
exports.RECEIPT_BUSY_TTL_SEC = 300;
exports.OCR_COST_PER_PART = 2.0;
async function withReceiptLock(cache, lockKey, work) {
    if (!(await cache.setIfAbsent(lockKey, exports.RECEIPT_BUSY_TTL_SEC)))
        return false;
    try {
        await work();
    }
    finally {
        await cache.del(lockKey);
    }
    return true;
}
async function continueReceiptWithPart(deps, args) {
    const { cache, subscriptions, ocr } = deps;
    const { receiptKey: key, userId, accountId, ttlSec } = args;
    const refund = () => subscriptions.refundAiUsage(userId, 'ocr', exports.OCR_COST_PER_PART, accountId);
    try {
        await subscriptions.trackAiUsage(userId, 'ocr', exports.OCR_COST_PER_PART, accountId);
    }
    catch (e) {
        if (e instanceof common_1.ForbiddenException)
            return { status: 'limit' };
        throw e;
    }
    await args.onCharged?.();
    const before = await cache.get(key);
    const appended = before && before.userId === userId ? await appendPart(cache, key, args.part, ttlSec) : 'expired';
    if (appended !== 'ok') {
        await refund();
        return { status: 'refused', reason: appended };
    }
    const data = await cache.get(key);
    if (!data) {
        await refund();
        return { status: 'refused', reason: 'expired' };
    }
    const parts = data.parts ?? [];
    await args.onAppended?.();
    let receipt;
    try {
        receipt = await ocr.parseReceiptParts(parts, data.userId, data.accountId, data.caption);
    }
    catch (error) {
        const current = await cache.get(key);
        if (current && current.parts?.length === parts.length) {
            await cache.set(key, before, ttlSec);
        }
        if (error instanceof common_1.BadRequestException) {
            await refund();
            return { status: 'refused', reason: 'unreadable' };
        }
        throw error;
    }
    const current = await cache.get(key);
    if (!current || current.parts?.length !== parts.length)
        return { status: 'superseded' };
    const updated = args.apply(current, receipt);
    await cache.set(key, updated, ttlSec);
    return { status: 'ok', receipt, data: updated };
}
function partRefusalMessage(reason) {
    switch (reason) {
        case 'full':
            return { key: 'receiptPartsFull', params: { max: String(exports.MAX_BOT_PARTS) } };
        case 'too_large':
            return { key: 'receiptPartTooLarge' };
        case 'unreadable':
            return { key: 'receiptScanFailed' };
        default:
            return { key: 'scanRequestExpired' };
    }
}
//# sourceMappingURL=bot-receipt-parts.js.map