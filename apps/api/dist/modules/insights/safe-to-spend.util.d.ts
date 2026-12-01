export interface SafeToSpendInputs {
    walletBalance: number;
    expectedIncome: number;
    upcomingSubscriptions: number;
    upcomingRecurring: number;
    goalContributions: number;
    buffer: number;
    daysRemaining: number;
}
export interface SafeToSpendResult {
    projectedObligations: number;
    projectedAvailable: number;
    safeToSpendToday: number;
}
export declare function computeSafeToSpend(inputs: SafeToSpendInputs): SafeToSpendResult;
