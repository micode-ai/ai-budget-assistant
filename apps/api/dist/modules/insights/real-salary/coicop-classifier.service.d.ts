import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../database/prisma.service';
export declare const CLASSIFY_BATCH = 50;
export type OpenAILike = {
    chat: {
        completions: {
            create(args: any): Promise<any>;
        };
    };
};
export declare const TOKENS_PER_CATEGORY = 12;
export declare function buildCoicopFormat(count: number): {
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
export declare function completionBudget(count: number): number;
export declare class CoicopClassifierService {
    private readonly prisma;
    private readonly logger;
    private readonly openai;
    constructor(prisma: PrismaService, config: ConfigService, openai?: OpenAILike | null);
    ensureClassified(accountId: string): Promise<void>;
}
