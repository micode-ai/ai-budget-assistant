import { z } from 'zod';
export declare const RcptRequestSchema: z.ZodObject<{
    token: z.ZodString;
    remoteIp: z.ZodString;
}, "strip", z.ZodTypeAny, {
    token: string;
    remoteIp: string;
}, {
    token: string;
    remoteIp: string;
}>;
export declare const HandoffPayloadSchema: z.ZodObject<{
    token: z.ZodString;
    remoteIp: z.ZodString;
    helo: z.ZodString;
    envelopeFrom: z.ZodString;
    auth: z.ZodObject<{
        spf: z.ZodString;
        dkim: z.ZodArray<z.ZodString, "many">;
        dmarc: z.ZodString;
        arc: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        spf: string;
        dkim: string[];
        dmarc: string;
        arc: string;
    }, {
        spf: string;
        dkim: string[];
        dmarc: string;
        arc: string;
    }>;
    messageIdHash: z.ZodString;
    fromAddress: z.ZodString;
    subject: z.ZodNullable<z.ZodString>;
    date: z.ZodNullable<z.ZodString>;
    kind: z.ZodEnum<["receipt", "forwarding_verification"]>;
    verificationCode: z.ZodOptional<z.ZodString>;
    document: z.ZodOptional<z.ZodObject<{
        kind: z.ZodEnum<["pdf", "image", "text"]>;
        mimeType: z.ZodString;
        filename: z.ZodOptional<z.ZodString>;
        base64: z.ZodOptional<z.ZodString>;
        text: z.ZodOptional<z.ZodString>;
        contentHash: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        kind: "pdf" | "image" | "text";
        contentHash: string;
        mimeType: string;
        text?: string | undefined;
        base64?: string | undefined;
        filename?: string | undefined;
    }, {
        kind: "pdf" | "image" | "text";
        contentHash: string;
        mimeType: string;
        text?: string | undefined;
        base64?: string | undefined;
        filename?: string | undefined;
    }>>;
    ignoredAttachmentCount: z.ZodNumber;
}, "strip", z.ZodTypeAny, {
    date: string | null;
    token: string;
    auth: {
        spf: string;
        dkim: string[];
        dmarc: string;
        arc: string;
    };
    kind: "receipt" | "forwarding_verification";
    subject: string | null;
    messageIdHash: string;
    fromAddress: string;
    ignoredAttachmentCount: number;
    remoteIp: string;
    helo: string;
    envelopeFrom: string;
    document?: {
        kind: "pdf" | "image" | "text";
        contentHash: string;
        mimeType: string;
        text?: string | undefined;
        base64?: string | undefined;
        filename?: string | undefined;
    } | undefined;
    verificationCode?: string | undefined;
}, {
    date: string | null;
    token: string;
    auth: {
        spf: string;
        dkim: string[];
        dmarc: string;
        arc: string;
    };
    kind: "receipt" | "forwarding_verification";
    subject: string | null;
    messageIdHash: string;
    fromAddress: string;
    ignoredAttachmentCount: number;
    remoteIp: string;
    helo: string;
    envelopeFrom: string;
    document?: {
        kind: "pdf" | "image" | "text";
        contentHash: string;
        mimeType: string;
        text?: string | undefined;
        base64?: string | undefined;
        filename?: string | undefined;
    } | undefined;
    verificationCode?: string | undefined;
}>;
export type HandoffPayload = z.infer<typeof HandoffPayloadSchema>;
export declare const ConfirmBodySchema: z.ZodObject<{
    expenseId: z.ZodString;
}, "strip", z.ZodTypeAny, {
    expenseId: string;
}, {
    expenseId: string;
}>;
export declare const PatchAddressBodySchema: z.ZodObject<{
    targetAccountId: z.ZodString;
}, "strip", z.ZodTypeAny, {
    targetAccountId: string;
}, {
    targetAccountId: string;
}>;
export declare const ListQuerySchema: z.ZodObject<{
    status: z.ZodDefault<z.ZodEnum<["pending", "handled"]>>;
}, "strip", z.ZodTypeAny, {
    status: "pending" | "handled";
}, {
    status?: "pending" | "handled" | undefined;
}>;
