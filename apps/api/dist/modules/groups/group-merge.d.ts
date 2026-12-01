export interface MergeMember {
    id: string;
    userId: string | null;
    claimTokenHash: string | null;
}
export type MergeRefusal = 'same_member' | 'both_app_users';
export declare function normaliseMergePair(a: MergeMember, b: MergeMember): {
    ok: true;
    from: MergeMember;
    into: MergeMember;
} | {
    ok: false;
    reason: MergeRefusal;
};
export declare function mergeConsent(actor: {
    id: string;
    isOwner: boolean;
}, from: MergeMember, into: MergeMember): boolean;
export type MergeSplitType = 'equal' | 'exact' | 'percentage' | 'shares';
export interface MergeShare {
    id: string;
    memberId: string;
    shareValue: number | null;
    shareAmount: number;
}
export interface MergeExpense {
    id: string;
    splitType: MergeSplitType;
    shares: MergeShare[];
}
export interface MergeClaim {
    id: string;
    itemId: string;
    memberId: string;
    shareBp: number | null;
}
export interface MergeSettlement {
    id: string;
    fromMemberId: string;
    toMemberId: string;
    voidedAt: Date | string | null;
}
export interface MemberMergePlan {
    shareRepoints: string[];
    shareCombines: {
        expenseId: string;
        keepId: string;
        deleteId: string;
        shareAmount: number;
        shareValue: number | null;
    }[];
    splitTypeChanges: {
        expenseId: string;
        splitType: 'shares';
        values: {
            shareId: string;
            value: number;
        }[];
    }[];
    claimRepoints: string[];
    claimUpdates: {
        id: string;
        shareBp: number | null;
    }[];
    claimDeletes: string[];
    settlementVoids: string[];
}
export declare function apportionBp(weights: number[]): number[];
export declare function planMemberMerge(input: {
    fromId: string;
    intoId: string;
    expenses: MergeExpense[];
    claims: MergeClaim[];
    settlements: MergeSettlement[];
    removedMemberIds?: Iterable<string>;
}): MemberMergePlan;
export declare const MERGE_BALANCE_EPSILON = 0.005;
export declare function checkMergeBalances(before: Map<string, number>, after: Map<string, number>, fromId: string, intoId: string): string[];
