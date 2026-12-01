import type { LedgerNote } from '../../all-accounts/all-accounts.types';
export interface ConsolidatedLabels {
    allAccounts: string;
    accounts: string;
    notIncluded: string;
    other: string;
    notes: Record<NonNullable<LedgerNote>, string>;
}
export declare function consolidatedLabels(locale?: string): ConsolidatedLabels;
