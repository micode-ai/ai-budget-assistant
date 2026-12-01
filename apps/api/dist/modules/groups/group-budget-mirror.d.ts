import type { GroupCashLegKind } from '@budget/shared-types';
export declare const MIRROR_EXACT_DAYS = 3;
export declare const MIRROR_SUGGEST_DAYS = 7;
export declare const MIRROR_SUGGEST_AMOUNT_RATIO = 0.1;
export declare const MAX_SUGGESTIONS_PER_LEG = 5;
export declare function mirrorStartFor(now: Date): Date;
export declare function dayDistance(a: Date, b: Date): number;
export declare const legKeyOf: (kind: GroupCashLegKind, refId: string) => string;
export declare const legSide: (kind: GroupCashLegKind) => "expense" | "income";
export declare const candidateKeyOf: (side: "expense" | "income", id: string) => string;
export declare const pairKeyOf: (legKey: string, candidateKey: string) => string;
export interface DesiredShare {
    groupExpenseId: string;
    share: number;
    date: Date;
}
export interface ExistingShareRow {
    id: string;
    groupExpenseId: string;
    isDeleted: boolean;
    date: Date;
    groupShareAmount: number | null;
}
export interface ShareRowPlan {
    create: DesiredShare[];
    update: Array<{
        id: string;
        desired: DesiredShare;
        reprice: boolean;
    }>;
    remove: string[];
    detach: string[];
}
export declare function planShareRows(desired: DesiredShare[], existing: ExistingShareRow[]): ShareRowPlan;
export interface CashLeg {
    key: string;
    kind: GroupCashLegKind;
    refId: string;
    amount: number;
    currencyCode: string;
    date: Date;
    authoredByMe: boolean;
    addedByName?: string | null;
}
export interface CashCandidate {
    key: string;
    side: 'expense' | 'income';
    id: string;
    amount: number;
    currencyCode: string;
    date: Date;
}
export declare const isExactMatch: (leg: CashLeg, c: CashCandidate) => boolean;
export declare const isNearMatch: (leg: CashLeg, c: CashCandidate) => boolean;
export interface CashLinkPlan {
    auto: Array<{
        leg: CashLeg;
        candidate: CashCandidate;
    }>;
    suggestions: Array<{
        leg: CashLeg;
        candidate: CashCandidate;
    }>;
}
export declare function planCashLinks(legs: CashLeg[], candidates: CashCandidate[], rejected: ReadonlySet<string>): CashLinkPlan;
export declare function countedOutflow(rows: Array<{
    amount: number;
    isSplitReceivable: boolean;
    isDeleted?: boolean;
}>): number;
