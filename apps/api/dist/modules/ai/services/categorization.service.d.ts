import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../database/prisma.service';
import { EmbeddingService } from './embedding.service';
export declare function buildParseFormat(kind: 'expense' | 'income', categoryNames: string[]): {
    type: "json_schema";
    json_schema: {
        name: string;
        strict: boolean;
        schema: {
            type: string;
            additionalProperties: boolean;
            required: string[];
            properties: Record<string, unknown>;
        };
    };
};
export declare function buildCategorizeFormat(categoryNames: string[]): {
    type: "json_schema";
    json_schema: {
        name: string;
        strict: boolean;
        schema: {
            type: string;
            additionalProperties: boolean;
            required: string[];
            properties: Record<string, unknown>;
        };
    };
};
export declare class CategorizationService {
    private readonly configService;
    private readonly prisma;
    private readonly embeddingService;
    private readonly logger;
    private readonly openai;
    constructor(configService: ConfigService, prisma: PrismaService, embeddingService: EmbeddingService);
    suggestFromHistory(accountId: string, description: string): Promise<{
        categoryId: string;
        categoryName: string;
        confidence: number;
    } | null>;
    parseExpenseFromText(text: string, userId: string, accountId: string): Promise<{
        amount: any;
        currencyCode: any;
        description: any;
        categoryId: string | undefined;
        categorySuggestion: any;
        confidence: any;
        merchant: any;
    }>;
    parseIncomeFromText(text: string, userId: string, accountId: string): Promise<{
        amount: any;
        currencyCode: any;
        description: any;
        categoryId: string | undefined;
        categorySuggestion: any;
        confidence: any;
    }>;
    categorize(description: string, userId: string, accountId: string): Promise<{
        categoryId: string | undefined;
        categoryName: any;
        confidence: any;
    }>;
}
