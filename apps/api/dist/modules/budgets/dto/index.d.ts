declare class BudgetCategoryAllocationDto {
    categoryId: string;
    amount: number;
}
export declare class CreateBudgetDto {
    localId: string;
    name: string;
    amount: number;
    currencyCode: string;
    period: string;
    startDate: string;
    endDate?: string;
    alertThreshold?: number;
    categories?: BudgetCategoryAllocationDto[];
}
export declare class UpdateBudgetDto {
    name?: string;
    amount?: number;
    currencyCode?: string;
    period?: string;
    startDate?: string;
    endDate?: string;
    alertThreshold?: number;
    isActive?: boolean;
    categories?: BudgetCategoryAllocationDto[];
}
export declare class BudgetFiltersDto {
    isActive?: boolean;
}
export {};
