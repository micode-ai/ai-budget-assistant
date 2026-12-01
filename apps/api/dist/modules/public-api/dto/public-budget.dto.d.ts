export declare const EX_BUDGET_ID = "4c8e2a6f-1b3d-4f5a-9c7e-0a2b4d6f8e10";
export declare const BUDGET_PERIODS: readonly ["daily", "weekly", "monthly", "yearly", "custom"];
export declare const PUBLIC_BUDGET_NAME_MAX = 200;
export declare const PUBLIC_ALLOCATIONS_MAX = 100;
export declare class PublicBudgetAllocationInput {
    category_id: string;
    amount: string;
}
export declare class PublicBudgetCreateDto {
    name: string;
    amount: string;
    currency?: string;
    period: string;
    start_date: string;
    end_date?: string;
    alert_threshold?: number;
    allocations?: PublicBudgetAllocationInput[];
}
export declare class PublicBudgetUpdateDto {
    name?: string;
    amount?: string;
    currency?: string;
    period?: string;
    start_date?: string;
    end_date?: string;
    alert_threshold?: number;
    allocations?: PublicBudgetAllocationInput[];
}
export declare class PublicBudgetAllocation {
    category_id: string;
    category_name: string | null;
    amount: string;
}
export declare class PublicBudgetProgress {
    period_start: string;
    period_end: string;
    spent: string;
    remaining: string;
    percent_used: number;
    projected_total: string;
}
export declare class PublicBudget {
    id: string;
    name: string | null;
    amount: string;
    currency: string;
    period: string;
    start_date: string;
    end_date: string | null;
    alert_threshold: number;
    is_active: boolean;
    allocations: PublicBudgetAllocation[];
    progress: PublicBudgetProgress;
    encrypted_fields: string[];
    created_at: string;
    updated_at: string;
}
export declare class PublicBudgetList {
    data: PublicBudget[];
}
