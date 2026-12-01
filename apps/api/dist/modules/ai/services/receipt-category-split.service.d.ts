import { ConfigService } from '@nestjs/config';
import { CacheService } from '../../../common/cache/cache.service';
import { ProductRulesService } from '../../merchant-rules/product-rules.service';
import { depositCategoryName } from '../../../common/utils/deposit-category';
type TreeCategory = {
    id: string;
    name: string;
    parentId?: string | null;
    systemKey?: string | null;
};
export interface ClassifyLine {
    index: number;
    label: string;
    ruleKey: string;
    amount: number;
}
export interface ProposedCategory {
    name: string;
    itemIndexes: number[];
}
export interface ClassifyResult {
    assignments: Map<number, string>;
    proposals: ProposedCategory[];
}
export declare const MAX_PROPOSED_CATEGORIES = 3;
export declare const PROPOSED_KEY_PREFIX = "proposed:";
export declare const proposedKey: (name: string) => string;
export declare const isProposedKey: (key: string) => boolean;
export declare const proposedNameFromKey: (key: string) => string;
export { depositCategoryName };
export declare function buildSplitFormat(categoryNames: string[]): {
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
                            line: {
                                type: string;
                            };
                            category: {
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
                            lines: {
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
export declare class ReceiptCategorySplitService {
    private readonly configService;
    private readonly productRules;
    private readonly cache;
    private readonly logger;
    private readonly openai;
    constructor(configService: ConfigService, productRules: ProductRulesService, cache: CacheService);
    classify(params: {
        accountId: string;
        items: ClassifyLine[];
        categories: TreeCategory[];
        language?: string;
    }): Promise<ClassifyResult>;
    private classifyWithModel;
    private validateAssignments;
    private validateProposals;
    private hasQuotaRemaining;
    private recordInferenceUse;
    private quotaKey;
}
