export declare const FAT_FINDER_FINDING_TYPES: readonly ["subscription", "recurring_splurge", "large_one_off", "category_excess", "service_overuse"];
export type FatFinderFindingType = (typeof FAT_FINDER_FINDING_TYPES)[number];
export type FatFinderSeverity = 'low' | 'medium' | 'high';
export interface FatFinderRelatedExpense {
    description: string;
    amount: number;
    date: string;
}
export interface FatFinderFinding {
    type: FatFinderFindingType;
    title: string;
    description: string;
    currentMonthly: number;
    suggestedMonthly: number;
    potentialSavings: number;
    severity: FatFinderSeverity;
    actionSuggestion: string;
    relatedExpenses: FatFinderRelatedExpense[];
}
export declare function computeSeverity(potentialSavings: number, totalSpent: number): FatFinderSeverity;
export declare function normalizeFatFinderFindings(rawFindings: unknown, totalSpent: number, maxFindings?: number): {
    findings: FatFinderFinding[];
    totalPotentialSavings: number;
};
