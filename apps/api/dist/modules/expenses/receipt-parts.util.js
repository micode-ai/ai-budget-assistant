"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RECEIPT_PART_MIME_TYPES = exports.RECEIPT_PART_MAX_BASE64_CHARS = exports.RECEIPT_PART_MAX_BYTES = exports.RECEIPT_EXTRA_PARTS_MAX = exports.RECEIPT_PARTS_MAX_TOTAL = void 0;
exports.decodeReceiptParts = decodeReceiptParts;
const common_1 = require("@nestjs/common");
const sanitize_1 = require("../ai/utils/sanitize");
Object.defineProperty(exports, "RECEIPT_PART_MIME_TYPES", { enumerable: true, get: function () { return sanitize_1.RECEIPT_PART_MIME_TYPES; } });
exports.RECEIPT_PARTS_MAX_TOTAL = 4;
exports.RECEIPT_EXTRA_PARTS_MAX = exports.RECEIPT_PARTS_MAX_TOTAL - 1;
exports.RECEIPT_PART_MAX_BYTES = 8 * 1024 * 1024;
exports.RECEIPT_PART_MAX_BASE64_CHARS = Math.ceil(exports.RECEIPT_PART_MAX_BYTES / 3) * 4;
function normalizeMime(mime) {
    const m = (typeof mime === 'string' && mime ? mime : 'image/jpeg').toLowerCase();
    return m === 'image/jpg' ? 'image/jpeg' : m;
}
function decodeReceiptParts(parts, min, max) {
    if (!Array.isArray(parts) || parts.length < min || parts.length > max) {
        throw new common_1.BadRequestException('parts_count');
    }
    return parts.map((raw) => {
        const p = raw;
        if (!p || typeof p.imageBase64 !== 'string' || p.imageBase64.length === 0) {
            throw new common_1.BadRequestException('parts_empty');
        }
        const mimeType = normalizeMime(p.mimeType);
        if (!sanitize_1.RECEIPT_PART_MIME_TYPES.includes(mimeType))
            throw new common_1.BadRequestException('parts_mime');
        if (p.imageBase64.length > exports.RECEIPT_PART_MAX_BASE64_CHARS)
            throw new common_1.BadRequestException('parts_size');
        const image = Buffer.from(p.imageBase64, 'base64');
        if (image.length === 0)
            throw new common_1.BadRequestException('parts_empty');
        return { image, mimeType };
    });
}
//# sourceMappingURL=receipt-parts.util.js.map