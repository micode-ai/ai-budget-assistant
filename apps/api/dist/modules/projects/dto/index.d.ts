export declare class CreateProjectDto {
    localId: string;
    name: string;
    description?: string;
    color?: string;
    icon?: string;
    startDate?: string;
    endDate?: string;
    budget?: number;
    currencyCode?: string;
}
export declare class UpdateProjectDto {
    name?: string;
    description?: string;
    color?: string;
    icon?: string;
    startDate?: string;
    endDate?: string;
    budget?: number;
    currencyCode?: string;
    isArchived?: boolean;
}
export declare class AddProjectExpenseDto {
    expenseId: string;
}
export declare class AddProjectIncomeDto {
    incomeId: string;
}
