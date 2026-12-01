import type { SalaryCandidate } from '@budget/shared-types';
export interface IncomeRow {
    amount: number;
    currencyCode: string;
    date: Date;
    description: string | null;
    categoryId: string | null;
    categoryName: string | null;
    isDebt: boolean;
    isDebtRepayment: boolean;
    clientId: string;
}
export declare function descriptionKey(description: string | null): string;
export declare function salaryKeyOf(r: Pick<IncomeRow, 'categoryId' | 'description' | 'currencyCode'>): string;
export declare function isSalaryEligible(r: IncomeRow): boolean;
export declare function findSalaryCandidates(rows: IncomeRow[], now: Date): SalaryCandidate[];
export declare function nominalChange(input: {
    rows: IncomeRow[];
    salaryKey: string;
    now: Date;
    manualPreviousMonthly: number | null;
}): {
    nominalChangePct: number | null;
};
