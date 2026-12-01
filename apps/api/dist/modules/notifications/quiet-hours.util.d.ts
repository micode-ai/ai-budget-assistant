export declare function localMinutes(now: Date, tz: string | null | undefined): number;
export declare function isInQuietHours(now: Date, tz: string | null | undefined, start: number, end: number): boolean;
export declare function quietHoursReleaseAt(now: Date, tz: string | null | undefined, end: number): Date;
export declare function isValidMinuteOfDay(v: unknown): v is number;
