import { z } from 'zod';
export declare const CreateLeafletRequestSchema: z.ZodObject<{
    source: z.ZodEnum<["share", "picker", "upload", "pdf"]>;
    platform: z.ZodDefault<z.ZodOptional<z.ZodNullable<z.ZodEnum<["android", "web", "ios"]>>>>;
}, "strip", z.ZodTypeAny, {
    source: "pdf" | "share" | "picker" | "upload";
    platform: "ios" | "android" | "web" | null;
}, {
    source: "pdf" | "share" | "picker" | "upload";
    platform?: "ios" | "android" | "web" | null | undefined;
}>;
export declare const LeafletPageRequestSchema: z.ZodObject<{
    imageBase64: z.ZodString;
    mimeType: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    imageBase64: string;
    mimeType?: string | undefined;
}, {
    imageBase64: string;
    mimeType?: string | undefined;
}>;
export declare const LeafletPdfRequestSchema: z.ZodObject<{
    pdfBase64: z.ZodString;
}, "strip", z.ZodTypeAny, {
    pdfBase64: string;
}, {
    pdfBase64: string;
}>;
export declare const LeafletPushOpenedSchema: z.ZodObject<{
    pushKey: z.ZodString;
}, "strip", z.ZodTypeAny, {
    pushKey: string;
}, {
    pushKey: string;
}>;
export declare const AdminLeafletUpdateSchema: z.ZodObject<{
    chain: z.ZodOptional<z.ZodString>;
    validFrom: z.ZodOptional<z.ZodNullable<z.ZodEffects<z.ZodString, string, string>>>;
    validTo: z.ZodOptional<z.ZodNullable<z.ZodEffects<z.ZodString, string, string>>>;
}, "strict", z.ZodTypeAny, {
    chain?: string | undefined;
    validFrom?: string | null | undefined;
    validTo?: string | null | undefined;
}, {
    chain?: string | undefined;
    validFrom?: string | null | undefined;
    validTo?: string | null | undefined;
}>;
export declare const AdminLeafletItemUpdateSchema: z.ZodObject<{
    name: z.ZodOptional<z.ZodString>;
    canonicalName: z.ZodOptional<z.ZodString>;
    promoPrice: z.ZodOptional<z.ZodNumber>;
    regularPrice: z.ZodOptional<z.ZodNullable<z.ZodNumber>>;
    condition: z.ZodOptional<z.ZodNullable<z.ZodString>>;
}, "strict", z.ZodTypeAny, {
    name?: string | undefined;
    canonicalName?: string | undefined;
    regularPrice?: number | null | undefined;
    promoPrice?: number | undefined;
    condition?: string | null | undefined;
}, {
    name?: string | undefined;
    canonicalName?: string | undefined;
    regularPrice?: number | null | undefined;
    promoPrice?: number | undefined;
    condition?: string | null | undefined;
}>;
export declare function parseBody<T>(schema: z.ZodType<T, z.ZodTypeDef, unknown>, body: unknown): T;
