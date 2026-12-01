import { z } from 'zod';
export declare function sanitizeForPrompt(text: string, maxLength?: number): string;
export declare const ScanPriceTagRequestSchema: z.ZodObject<{
    imageBase64: z.ZodString;
    mimeType: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    imageBase64: string;
    mimeType?: string | undefined;
}, {
    imageBase64: string;
    mimeType?: string | undefined;
}>;
export declare const RECEIPT_PART_MIME_TYPES: string[];
export declare const ScanReceiptRequestSchema: z.ZodEffects<z.ZodObject<{
    imageBase64: z.ZodOptional<z.ZodString>;
    images: z.ZodOptional<z.ZodArray<z.ZodEffects<z.ZodObject<{
        imageBase64: z.ZodString;
        mimeType: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        imageBase64: string;
        mimeType?: string | undefined;
    }, {
        imageBase64: string;
        mimeType?: string | undefined;
    }>, {
        imageBase64: string;
        mimeType?: string | undefined;
    }, {
        imageBase64: string;
        mimeType?: string | undefined;
    }>, "many">>;
    userPrompt: z.ZodOptional<z.ZodString>;
    mimeType: z.ZodOptional<z.ZodString>;
    communityBaseline: z.ZodOptional<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    imageBase64?: string | undefined;
    mimeType?: string | undefined;
    images?: {
        imageBase64: string;
        mimeType?: string | undefined;
    }[] | undefined;
    userPrompt?: string | undefined;
    communityBaseline?: boolean | undefined;
}, {
    imageBase64?: string | undefined;
    mimeType?: string | undefined;
    images?: {
        imageBase64: string;
        mimeType?: string | undefined;
    }[] | undefined;
    userPrompt?: string | undefined;
    communityBaseline?: boolean | undefined;
}>, {
    imageBase64?: string | undefined;
    mimeType?: string | undefined;
    images?: {
        imageBase64: string;
        mimeType?: string | undefined;
    }[] | undefined;
    userPrompt?: string | undefined;
    communityBaseline?: boolean | undefined;
}, {
    imageBase64?: string | undefined;
    mimeType?: string | undefined;
    images?: {
        imageBase64: string;
        mimeType?: string | undefined;
    }[] | undefined;
    userPrompt?: string | undefined;
    communityBaseline?: boolean | undefined;
}>;
