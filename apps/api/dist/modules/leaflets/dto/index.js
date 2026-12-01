"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdminLeafletItemUpdateSchema = exports.AdminLeafletUpdateSchema = exports.LeafletPushOpenedSchema = exports.LeafletPdfRequestSchema = exports.LeafletPageRequestSchema = exports.CreateLeafletRequestSchema = void 0;
exports.parseBody = parseBody;
const common_1 = require("@nestjs/common");
const zod_1 = require("zod");
exports.CreateLeafletRequestSchema = zod_1.z.object({
    source: zod_1.z.enum(['share', 'picker', 'upload', 'pdf']),
    platform: zod_1.z.enum(['android', 'web', 'ios']).nullable().optional().default(null),
});
exports.LeafletPageRequestSchema = zod_1.z.object({
    imageBase64: zod_1.z.string().min(1),
    mimeType: zod_1.z.string().max(40).optional(),
});
exports.LeafletPdfRequestSchema = zod_1.z.object({
    pdfBase64: zod_1.z.string().min(1),
});
exports.LeafletPushOpenedSchema = zod_1.z.object({
    pushKey: zod_1.z.string().uuid(),
});
const YMD = zod_1.z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'expected YYYY-MM-DD')
    .refine((s) => {
    const d = new Date(`${s}T00:00:00.000Z`);
    return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === s;
}, 'not a calendar date');
const PRICE = zod_1.z.number().finite().positive().max(1_000_000);
exports.AdminLeafletUpdateSchema = zod_1.z
    .object({
    chain: zod_1.z.string().trim().min(1).max(64).optional(),
    validFrom: YMD.nullable().optional(),
    validTo: YMD.nullable().optional(),
})
    .strict();
exports.AdminLeafletItemUpdateSchema = zod_1.z
    .object({
    name: zod_1.z.string().trim().min(1).max(200).optional(),
    canonicalName: zod_1.z.string().trim().min(1).max(64).optional(),
    promoPrice: PRICE.optional(),
    regularPrice: PRICE.nullable().optional(),
    condition: zod_1.z.string().trim().max(80).nullable().optional(),
})
    .strict();
function parseBody(schema, body) {
    const result = schema.safeParse(body);
    if (!result.success) {
        throw new common_1.BadRequestException(result.error.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`));
    }
    return result.data;
}
//# sourceMappingURL=index.js.map