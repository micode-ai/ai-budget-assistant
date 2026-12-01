import { ConfigService } from '@nestjs/config';
import type { CategorizeSuggestionsResponse } from '@budget/shared-types';
import { PrismaService } from '../../../database/prisma.service';
import { CacheService } from '../../../common/cache/cache.service';
import { MerchantRulesService } from '../../merchant-rules/merchant-rules.service';
export declare function buildCategorizeSuggestionsFormat(existingNames: string[]): {
    type: "json_schema";
    json_schema: {
        name: string;
        strict: boolean;
        schema: {
            type: string;
            additionalProperties: boolean;
            required: string[];
            properties: {
                assignments: {
                    type: string;
                    items: {
                        type: string;
                        additionalProperties: boolean;
                        required: string[];
                        properties: {
                            index: {
                                type: string;
                            };
                            categoryName: {
                                type: string;
                                enum: string[];
                            } | {
                                type: string;
                                enum?: undefined;
                            };
                        };
                    };
                };
                newCategories: {
                    type: string;
                    items: {
                        type: string;
                        additionalProperties: boolean;
                        required: string[];
                        properties: {
                            name: {
                                type: string;
                            };
                            indexes: {
                                type: string;
                                items: {
                                    type: string;
                                };
                            };
                        };
                    };
                };
            };
        };
    };
};
export declare class CategorizeSuggestionsService {
    private readonly configService;
    private readonly prisma;
    private readonly cache;
    private readonly merchantRules;
    private readonly logger;
    private readonly openai;
    constructor(configService: ConfigService, prisma: PrismaService, cache: CacheService, merchantRules: MerchantRulesService);
    suggest(accountId: string): Promise<CategorizeSuggestionsResponse>;
    private askModel;
}
