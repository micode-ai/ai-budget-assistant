export interface MerchantCategoryRuleResponse {
    id: string;
    merchantNormalized: string;
    categoryId: string;
    categoryName: string;
    categoryIcon: string | null;
    createdAt: string;
    updatedAt: string;
}
export declare class ReapplyMerchantRuleDto {
    categoryIds: string[];
}
