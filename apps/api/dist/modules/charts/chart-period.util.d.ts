import type { ChartRequest } from './chart-types';
export interface ChartWindow {
    from: string;
    to: string;
    prevFrom: string;
    prevTo: string;
    bucket: 'day' | 'week' | 'month';
}
export declare function dayMs(key: string): number;
export declare function keyOfMs(ms: number): string;
export declare function addDays(key: string, n: number): string;
export declare function daysBetween(from: string, to: string): number;
export declare function todayKey(now: Date, timezone: string): string;
export declare function mondayOf(key: string): string;
export declare function monthWindowFor(now: Date, timezone: string, anchorDay: number | null, delta: number): {
    from: string;
    to: string;
};
export declare function resolveWindow(req: ChartRequest, now: Date, timezone: string, anchorDay: number | null): ChartWindow;
