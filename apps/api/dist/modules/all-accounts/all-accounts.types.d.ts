export type LedgerNote = 'planned' | 'splitReceivable' | 'internalTransfer' | null;
export interface MergedCategory {
    key: string;
    name: string;
    systemKey: string | null;
}
export interface LedgerRow {
    accountId: string;
    kind: 'expense' | 'income';
    date: string;
    description: string;
    amount: number;
    currencyCode: string;
    amountBase: number | null;
    category: MergedCategory;
    note: LedgerNote;
}
