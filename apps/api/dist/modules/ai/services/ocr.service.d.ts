import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../database/prisma.service';
import type { ReceiptCheckFinding, ReceiptDuplicateMatch, ReceiptImagePart } from '@budget/shared-types';
import { ReceiptDuplicateService } from '../../expenses/receipt-duplicate.service';
import { ReceiptFinalizerService, type ReceiptFinalizeOptions } from './receipt-finalizer.service';
import { ReceiptPdfService } from './receipt-pdf.service';
import { UsageTrackingService } from '../../subscriptions/usage-tracking.service';
import { type ReceiptFuel } from '../utils/receipt-fuel';
export interface ReceiptItem {
    description: string;
    canonicalName?: string;
    quantity?: number;
    unitPrice?: number;
    totalPrice: number;
    categoryId?: string | null;
    categoryName?: string | null;
    lineDiscount?: number;
}
export interface ReceiptItemCategory {
    index: number;
    categoryId: string | null;
    categoryName: string;
}
export declare function buildCanonicalNameFallback(description: string): string | null;
export interface ParsedReceipt {
    merchantName: string | null;
    merchantAddress: string | null;
    merchantStreet?: string | null;
    merchantCity?: string | null;
    merchantPostalCode?: string | null;
    merchantCountry?: string | null;
    date: string | null;
    time: string | null;
    items: ReceiptItem[];
    subtotal: number | null;
    discount: number | null;
    deposit: number | null;
    tax: number | null;
    total: number;
    currency: string;
    paymentMethod: string | null;
    confidence: number;
    fuel?: ReceiptFuel | null;
}
export interface ReceiptCategorySplitPayload {
    categoryId: string | null;
    categoryName: string;
    amount: number;
    percentage: number;
    itemIndexes: number[];
}
export interface ReceiptExpense {
    amount: number;
    discountAmount: number | null;
    depositAmount: number | null;
    currencyCode: string;
    description: string;
    categoryId: string | null;
    categorySuggestion: string | null;
    merchant: string | null;
    date: string | null;
    confidence: number;
    receiptItems: ReceiptItem[];
    fuel?: ReceiptFuel | null;
    location: {
        lat: number;
        lng: number;
        name: string;
    } | null;
    priceFindings: ReceiptCheckFinding[];
    categorySplits: ReceiptCategorySplitPayload[];
    fingerprint?: string;
    scanAttestation?: string;
    possibleDuplicate?: ReceiptDuplicateMatch | null;
}
export interface CategoryWithName {
    id: string;
    name: string;
}
export declare const RECEIPT_RESPONSE_FORMAT: {
    type: "json_schema";
    json_schema: {
        name: string;
        strict: boolean;
        schema: {
            type: string;
            additionalProperties: boolean;
            required: string[];
            properties: {
                merchantName: {
                    readonly type: readonly ["string", "null"];
                };
                merchantAddress: {
                    readonly type: readonly ["string", "null"];
                };
                merchantStreet: {
                    readonly type: readonly ["string", "null"];
                };
                merchantCity: {
                    readonly type: readonly ["string", "null"];
                };
                merchantPostalCode: {
                    readonly type: readonly ["string", "null"];
                };
                merchantCountry: {
                    readonly type: readonly ["string", "null"];
                };
                date: {
                    readonly type: readonly ["string", "null"];
                };
                time: {
                    readonly type: readonly ["string", "null"];
                };
                items: {
                    type: string;
                    items: {
                        type: string;
                        additionalProperties: boolean;
                        required: string[];
                        properties: {
                            description: {
                                type: string;
                            };
                            canonicalName: {
                                readonly type: readonly ["string", "null"];
                            };
                            quantity: {
                                readonly type: readonly ["number", "null"];
                            };
                            unitPrice: {
                                readonly type: readonly ["number", "null"];
                            };
                            totalPrice: {
                                type: string;
                            };
                        };
                    };
                };
                subtotal: {
                    readonly type: readonly ["number", "null"];
                };
                discount: {
                    readonly type: readonly ["number", "null"];
                };
                deposit: {
                    readonly type: readonly ["number", "null"];
                };
                tax: {
                    readonly type: readonly ["number", "null"];
                };
                total: {
                    readonly type: readonly ["number", "null"];
                };
                currency: {
                    readonly type: readonly ["string", "null"];
                };
                paymentMethod: {
                    readonly type: readonly ["string", "null"];
                };
                suggestedCategory: {
                    readonly type: readonly ["string", "null"];
                };
                confidence: {
                    readonly type: readonly ["number", "null"];
                };
                fuel: {
                    anyOf: ({
                        type: string;
                        additionalProperties?: undefined;
                        required?: undefined;
                        properties?: undefined;
                    } | {
                        type: string;
                        additionalProperties: boolean;
                        required: string[];
                        properties: {
                            litres: {
                                readonly type: readonly ["number", "null"];
                            };
                            pricePerLitre: {
                                readonly type: readonly ["number", "null"];
                            };
                            fuelType: {
                                type: string;
                                enum: string[];
                            };
                        };
                    })[];
                };
            };
        };
    };
};
export declare const RECEIPT_PARTS_MIN = 2;
export declare const RECEIPT_PARTS_MAX = 4;
export declare const OCR_REREAD_FEATURE_TYPE = "ocr_reread";
export declare function stripUrlsFromText(text: string): string;
export declare class OcrService {
    private readonly configService;
    private readonly prisma;
    private readonly receiptFinalizer;
    private readonly receiptPdf;
    private readonly subscriptions;
    private readonly receiptDuplicates?;
    private readonly logger;
    private readonly openai;
    constructor(configService: ConfigService, prisma: PrismaService, receiptFinalizer: ReceiptFinalizerService, receiptPdf: ReceiptPdfService, subscriptions: UsageTrackingService, receiptDuplicates?: ReceiptDuplicateService | undefined);
    private buildReceiptSystemPrompt;
    private buildReceiptUserText;
    private readReceipt;
    private getExpenseCategories;
    private getUserOcrPrefs;
    private validateAndNormalizeReceipt;
    private normalizeDate;
    parseReceipt(imageBase64: string, userId: string, accountId: string, userPrompt?: string, imageDataUrl?: string, scanOptions?: ReceiptFinalizeOptions): Promise<ReceiptExpense>;
    parseReceiptParts(parts: ReceiptImagePart[], userId: string, accountId: string, userPrompt?: string, scanOptions?: ReceiptFinalizeOptions): Promise<ReceiptExpense>;
    private scanReceiptImages;
    private withDuplicateInfo;
    parseReceiptPdf(pdfBase64: string, userId: string, accountId: string, userPrompt?: string, scanOptions?: ReceiptFinalizeOptions): Promise<ReceiptExpense>;
    parseReceiptText(text: string, userId: string, accountId: string, userPrompt?: string, options?: {
        fingerprintSource?: string;
        logTag?: string;
        scanOptions?: ReceiptFinalizeOptions;
    }): Promise<ReceiptExpense>;
    private parseReceiptFile;
    extractTextFromImage(imageBase64: string, userId?: string): Promise<string>;
}
