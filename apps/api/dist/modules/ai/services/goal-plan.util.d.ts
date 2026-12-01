export type GoalFeasibility = 'easy' | 'moderate' | 'challenging' | 'unrealistic';
export interface GoalPlanInputs {
    targetAmount: number;
    currentAmount: number;
    monthsRemaining: number;
    avgMonthlyIncome: number;
    avgMonthlyExpenses: number;
    now: Date;
    deadline: Date;
}
export interface GoalCheckpoint {
    date: string;
    targetAmount: number;
    label: string;
}
export interface GoalCategoryLimit {
    categoryName: string;
    currentMonthly: number;
    suggestedMonthly: number;
    savingsPerMonth: number;
}
export interface ComputedGoalPlan {
    monthlyContribution: number;
    weeklyContribution: number;
    checkpoints: GoalCheckpoint[];
    estimatedCompletionDate: string;
    feasibility: GoalFeasibility;
}
export interface GoalPlanNarrative {
    categoryLimits?: Array<{
        categoryName?: unknown;
        suggestedMonthly?: unknown;
    }>;
    checkpointLabels?: unknown;
    summary?: unknown;
}
export declare function computeFeasibility(monthlyRequired: number, avgMonthlyIncome: number, avgMonthlyExpenses: number): GoalFeasibility;
export declare function computeGoalPlan(input: GoalPlanInputs): ComputedGoalPlan;
export declare function mergeGoalPlan(computed: ComputedGoalPlan, categories: Array<{
    name: string;
    monthlyAvg: number;
}>, narrative: GoalPlanNarrative | null, fallbackSummary: string): {
    checkpoints: GoalCheckpoint[];
    categoryLimits: GoalCategoryLimit[];
    summary: string;
    monthlyContribution: number;
    weeklyContribution: number;
    estimatedCompletionDate: string;
    feasibility: GoalFeasibility;
};
