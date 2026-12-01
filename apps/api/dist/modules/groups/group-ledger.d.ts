import { type ShareType } from '../expenses/trip-share-calculator';
export interface LedgerMember {
    id: string;
}
export interface LedgerExpense {
    id: string;
    paidByMemberId: string;
    amount: number;
    deletedAt?: Date | string | null;
    shares: {
        memberId: string;
        shareAmount: number;
    }[];
}
export interface LedgerSettlement {
    id: string;
    fromMemberId: string;
    toMemberId: string;
    amount: number;
    voidedAt?: Date | string | null;
}
export interface LedgerBalance {
    memberId: string;
    netAmount: number;
}
export interface LedgerTransfer {
    fromMemberId: string;
    toMemberId: string;
    amount: number;
}
export interface GroupLedger {
    balances: LedgerBalance[];
    suggestedTransfers: LedgerTransfer[];
}
export interface RawGroupShare {
    memberId: string;
    value?: number;
}
export interface ResolvedGroupShare {
    memberId: string;
    shareValue: number | null;
    shareAmount: number;
}
export declare const SETTLE_TOLERANCE = 0.01;
export declare function resolveGroupShares(amount: number, splitType: ShareType, raw: RawGroupShare[]): ResolvedGroupShare[];
export declare function computeGroupLedger(members: LedgerMember[], expenses: LedgerExpense[], settlements: LedgerSettlement[]): GroupLedger;
export type SettlementRejection = 'same_member' | 'too_small' | 'not_debtor' | 'not_creditor' | 'exceeds_balance';
export type SettlementCheck = {
    ok: true;
    amount: number;
} | {
    ok: false;
    reason: SettlementRejection;
};
export declare function maxSettlementAmount(fromMemberId: string, toMemberId: string, balances: LedgerBalance[]): number | null;
export declare function validateSettlement(proposed: {
    fromMemberId: string;
    toMemberId: string;
    amount: number;
}, balances: LedgerBalance[]): SettlementCheck;
export declare function myShareThisMonth(memberId: string, expenses: (Omit<LedgerExpense, 'paidByMemberId' | 'amount'> & {
    date: Date | string;
})[], now?: Date): number;
