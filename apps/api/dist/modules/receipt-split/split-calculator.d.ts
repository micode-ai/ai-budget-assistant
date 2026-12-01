export interface SplitItem {
    id: string;
    totalPrice: number;
    lineDiscount?: number;
}
export interface ItemAssignment {
    participantId: string;
    itemIds: string[];
    itemShareBp?: Record<string, number>;
}
export interface ParticipantShare {
    participantId: string;
    amount: number;
}
export interface SplitResult {
    shares: ParticipantShare[];
    ownShare: number;
}
export declare function resolveItemSplit(items: SplitItem[], assignments: ItemAssignment[], billTotal: number, discountAmount?: number): SplitResult;
export declare function resolveEqualSplit(participantIds: string[], billTotal: number): SplitResult;
export interface ClaimedLine {
    id: string;
    totalPrice: number;
    lineDiscount?: number;
    claimantCount: number;
    shareBp?: number;
}
export interface LineShare {
    id: string;
    amount: number;
    sharedWith: number;
    shareBp?: number;
}
export interface ParticipantAssignmentSnapshot {
    participantId: string;
    itemIds: string[];
}
export declare function reassignSplitItem(items: SplitItem[], current: ParticipantAssignmentSnapshot[], itemId: string, newClaimantIds: string[], billTotal: number, discountAmount?: number): {
    assignments: ItemAssignment[];
    result: SplitResult;
};
export declare function allocateItemShares(lines: ClaimedLine[], totalAmount: number): LineShare[];
