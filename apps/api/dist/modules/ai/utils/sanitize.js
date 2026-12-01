"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ScanReceiptRequestSchema = exports.RECEIPT_PART_MIME_TYPES = exports.ScanPriceTagRequestSchema = void 0;
exports.sanitizeForPrompt = sanitizeForPrompt;
const zod_1 = require("zod");
function sanitizeForPrompt(text, maxLength = 200) {
    if (!text || typeof text !== 'string')
        return '';
    return text
        .slice(0, maxLength)
        .replace(/[\r\n\t]+/g, ' ')
        .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
        .replace(/\b(ignore|disregard|forget|override|system|assistant|instruction|jailbreak)\b/gi, (match) => match[0] + '\u200B' + match.slice(1))
        .replace(/\s{2,}/g, ' ')
        .trim();
}
exports.ScanPriceTagRequestSchema = zod_1.z.object({
    imageBase64: zod_1.z.string().min(1),
    mimeType: zod_1.z.string().optional(),
});
exports.RECEIPT_PART_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const ReceiptPartSchema = zod_1.z
    .object({
    imageBase64: zod_1.z.string().min(1, 'parts_empty'),
    mimeType: zod_1.z.string().optional(),
})
    .superRefine((part, ctx) => {
    const mime = (part.mimeType ?? '').toLowerCase();
    if (mime === 'application/pdf')
        ctx.addIssue({ code: zod_1.z.ZodIssueCode.custom, message: 'parts_with_pdf' });
    else if (mime && !exports.RECEIPT_PART_MIME_TYPES.includes(mime)) {
        ctx.addIssue({ code: zod_1.z.ZodIssueCode.custom, message: 'parts_mime' });
    }
});
exports.ScanReceiptRequestSchema = zod_1.z
    .object({
    imageBase64: zod_1.z.string().min(1).optional(),
    images: zod_1.z.array(ReceiptPartSchema).min(2, 'parts_count').max(4, 'parts_count').optional(),
    userPrompt: zod_1.z.string().max(300).optional(),
    mimeType: zod_1.z.string().optional(),
    communityBaseline: zod_1.z.boolean().optional(),
})
    .refine((b) => (b.imageBase64 !== undefined) !== (b.images !== undefined), {
    message: 'image_or_images',
});
//# sourceMappingURL=sanitize.js.map