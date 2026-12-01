export declare const PET_HISTORY_PERIODS: readonly [3, 6, 12, 24, 0];
export declare const PET_COST_KINDS: readonly ["food", "vet", "grooming", "supplies", "insurance", "other"];
export declare const PET_SPECIES: readonly ["dog", "cat", "other"];
export interface PetCostInput {
    expenseId: string;
    clientId: string | null;
    date: Date;
    amount: number;
    currencyCode: string;
    amountBase: number | null;
    merchant: string | null;
    description: string | null;
    kind: string;
}
export interface PetHistoryItem {
    expenseId: string;
    clientId: string | null;
    date: string;
    kind: string;
    amount: number;
    currencyCode: string;
    amountBase: number | null;
    merchant: string | null;
    description: string | null;
}
export interface PetHistory {
    months: number;
    from: string | null;
    total: number;
    perMonth: number;
    byKind: Record<string, number>;
    monthly: {
        month: string;
        total: number;
        byKind: Record<string, number>;
    }[];
    items: PetHistoryItem[];
}
export declare function petWindowStart(now: Date, months: number): Date;
export declare function computePetHistory(costs: PetCostInput[], months: number, now?: Date): PetHistory;
