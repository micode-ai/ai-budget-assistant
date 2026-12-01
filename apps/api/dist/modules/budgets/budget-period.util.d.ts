export declare function computeBudgetPeriod(budget: {
    period: string;
    startDate: Date;
    endDate: Date | null;
}, now?: Date, anchorDay?: number | null): {
    periodStart: Date;
    periodEnd: Date;
};
