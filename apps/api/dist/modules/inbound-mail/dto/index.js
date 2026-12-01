"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ListQuerySchema = exports.PatchAddressBodySchema = exports.ConfirmBodySchema = exports.HandoffPayloadSchema = exports.RcptRequestSchema = void 0;
const zod_1 = require("zod");
const inbound_mail_config_1 = require("../inbound-mail.config");
exports.RcptRequestSchema = zod_1.z.object({
    token: zod_1.z.string().max(64),
    remoteIp: zod_1.z.string().max(64),
});
const short = (max) => zod_1.z.string().max(max);
exports.HandoffPayloadSchema = zod_1.z.object({
    token: zod_1.z.string().regex(inbound_mail_config_1.INBOUND_TOKEN_PATTERN),
    remoteIp: short(64),
    helo: short(255),
    envelopeFrom: short(320),
    auth: zod_1.z.object({
        spf: short(32),
        dkim: zod_1.z.array(short(32)).max(10),
        dmarc: short(32),
        arc: short(32),
    }),
    messageIdHash: zod_1.z.string().regex(/^[0-9a-f]{64}$/),
    fromAddress: short(320),
    subject: short(2000).nullable(),
    date: short(64).nullable(),
    kind: zod_1.z.enum(['receipt', 'forwarding_verification']),
    verificationCode: zod_1.z.string().regex(/^\d{6,12}$/).optional(),
    document: zod_1.z
        .object({
        kind: zod_1.z.enum(['pdf', 'image', 'text']),
        mimeType: short(100),
        filename: short(255).optional(),
        base64: zod_1.z.string().max(14_500_000).optional(),
        text: zod_1.z.string().max(400_000).optional(),
        contentHash: short(128),
    })
        .optional(),
    ignoredAttachmentCount: zod_1.z.number().int().min(0).max(1000),
});
exports.ConfirmBodySchema = zod_1.z.object({
    expenseId: zod_1.z.string().min(1).max(100),
});
exports.PatchAddressBodySchema = zod_1.z.object({
    targetAccountId: zod_1.z.string().min(1).max(100),
});
exports.ListQuerySchema = zod_1.z.object({
    status: zod_1.z.enum(['pending', 'handled']).default('pending'),
});
//# sourceMappingURL=index.js.map