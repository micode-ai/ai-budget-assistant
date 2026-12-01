export declare const RESEND_GUARD_MS: number;
export declare function localParts(now: Date, timeZone: string): {
    weekday: number;
    hour: number;
    date: string;
};
export declare function isoWeekKey(now: Date, timeZone: string): string;
export declare function isDue(input: {
    now: Date;
    timeZone: string;
    day: number;
    hour: number;
    lastSentAt: Date | null;
}): boolean;
