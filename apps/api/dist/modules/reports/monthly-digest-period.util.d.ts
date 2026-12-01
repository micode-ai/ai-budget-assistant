export interface DigestPeriods {
    start: Date;
    end: Date;
    prevStart: Date;
    prevEnd: Date;
    label: string;
}
export declare function digestPeriodsEndingYesterday(now: Date, anchorDay: number | null): DigestPeriods | null;
