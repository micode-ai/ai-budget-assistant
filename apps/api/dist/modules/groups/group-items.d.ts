import { type ItemAssignment } from '../receipt-split/split-calculator';
import { type ResolvedGroupShare } from './group-ledger';
export declare const CLAIM_WINDOW_DAYS = 7;
export declare const CLAIM_WINDOW_MS: number;
export declare const MAX_ITEMS = 100;
export declare const BP_FULL = 10000;
export interface ItemRow {
    id: string;
    totalPrice: number;
    lineDiscount?: number | null;
}
export interface ClaimRow {
    itemId: string;
    memberId: string;
    shareBp: number | null;
}
export interface MemberAmount {
    memberId: string;
    amount: number;
}
export declare function claimsToAssignments(claims: ClaimRow[]): ItemAssignment[];
export declare function resolveItemizedSplit(input: {
    items: ItemRow[];
    claims: ClaimRow[];
    billTotal: number;
    discountAmount?: number | null;
    payerMemberId: string;
}): MemberAmount[];
export declare function toGroupCurrencyShares(lineShares: MemberAmount[], groupAmount: number, converted: boolean): ResolvedGroupShare[];
export interface ItemizedExpenseFigures {
    amount: number;
    originalAmount: number | null;
    discountAmount: number | null;
    paidByMemberId: string;
}
export declare function computeItemizedShares(expense: ItemizedExpenseFigures, items: ItemRow[], claims: ClaimRow[]): ResolvedGroupShare[];
export declare function sameShares(a: {
    memberId: string;
    shareAmount: number;
}[], b: {
    memberId: string;
    shareAmount: number;
}[]): boolean;
export declare function membersWithMovedShares(before: {
    memberId: string;
    shareAmount: number;
}[], after: {
    memberId: string;
    shareAmount: number;
}[]): string[];
export interface ClaimWindow {
    itemized: boolean;
    claimsOpenUntil: Date | string | null;
}
export declare function isClaimsOpen(e: ClaimWindow, now?: Date): boolean;
export declare function canManageClaims(actor: {
    id: string;
    isOwner: boolean;
}, e: {
    paidByMemberId: string;
    createdByMemberId: string;
}): boolean;
export declare function claimWindowEnd(from: Date): Date;
export type LinesRejection = 'no_items' | 'too_many_items' | 'bad_price' | 'bad_line_discount' | 'bad_discount' | 'lines_exceed_total';
export declare function validateItemLines(items: {
    totalPrice: number;
    lineDiscount?: number | null;
}[], billTotal: number, discountAmount?: number | null): LinesRejection | null;
export type ClaimRejection = 'bad_share' | 'line_over_full';
export declare function validateClaimShares(claims: ClaimRow[]): ClaimRejection | null;
export declare function applyOwnClaims(existing: ClaimRow[], memberId: string, scope: string[], checked: string[]): ClaimRow[];
export interface ManagedClaimEntry {
    memberId: string;
    itemIds: string[];
    shareBp?: Record<string, number>;
}
export declare function applyManagedClaims(existing: ClaimRow[], entries: ManagedClaimEntry[]): ClaimRow[];
export declare function myLineParts(items: ItemRow[], claims: ClaimRow[], memberId: string, billTotal: number, discountAmount?: number | null): {
    parts: Map<string, number>;
    total: number;
};
