export interface CalendarParts {
    year: number;
    month: number;
    day: number;
}
export declare function calendarPartsInTimezone(date: Date, timezone: string | null | undefined): CalendarParts;
export declare function formatInTimezone(date: Date, timezone: string | null | undefined, locale: string, options: Intl.DateTimeFormatOptions): string;
export declare function yearMonthIdInTimezone(date: Date, timezone: string | null | undefined): string;
