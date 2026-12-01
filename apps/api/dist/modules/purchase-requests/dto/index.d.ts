export declare class CreatePurchaseRequestApiDto {
    title: string;
    amount: number;
    currency: string;
    description?: string;
    categoryId?: string;
    merchant?: string;
    imageUrl?: string;
    expiresAt?: string;
}
export declare class UpdatePurchaseRequestApiDto {
    title?: string;
    amount?: number;
    currency?: string;
    description?: string;
    merchant?: string;
    imageUrl?: string;
}
export declare class VotePurchaseRequestApiDto {
    vote: 'APPROVE' | 'REJECT' | 'ABSTAIN';
    comment?: string;
}
export declare class UpdateApprovalRuleApiDto {
    rule: 'MAJORITY' | 'UNANIMOUS' | 'OWNER_ONLY';
}
