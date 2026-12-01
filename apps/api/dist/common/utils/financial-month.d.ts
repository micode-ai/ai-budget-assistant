export declare function normalizeAnchorDay(value: unknown): number | null;
export declare function financialMonth(now: Date, anchorDay: number | null): {
    start: Date;
    end: Date;
};
export declare function shiftFinancialMonth(ref: Date, delta: number, anchorDay: number | null): Date;
