import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../database/prisma.service';
import type { ScanPriceTagResponse } from '@budget/shared-types';
export declare const PRICE_TAG_FORMAT: {
    type: "json_schema";
    json_schema: {
        name: string;
        strict: boolean;
        schema: {
            type: string;
            additionalProperties: boolean;
            required: string[];
            properties: {
                productName: {
                    readonly type: readonly ["string", "null"];
                };
                price: {
                    readonly type: readonly ["number", "null"];
                };
                currencyCode: {
                    readonly type: readonly ["string", "null"];
                };
                size: {
                    readonly type: readonly ["string", "null"];
                };
                unitPriceText: {
                    readonly type: readonly ["string", "null"];
                };
                regularPrice: {
                    readonly type: readonly ["number", "null"];
                };
                promoUntil: {
                    readonly type: readonly ["string", "null"];
                };
                requiresLoyaltyCard: {
                    type: string;
                };
            };
        };
    };
};
export declare function normalizePriceTag(raw: unknown): ScanPriceTagResponse;
export declare class PriceTagService {
    private readonly configService;
    private readonly prisma;
    private readonly logger;
    private readonly openai;
    constructor(configService: ConfigService, prisma: PrismaService);
    scan(imageBase64: string, accountId: string, mimeType?: string): Promise<ScanPriceTagResponse>;
}
