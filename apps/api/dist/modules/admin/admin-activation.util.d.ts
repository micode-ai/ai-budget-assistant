import type { ActivationChannelRow, ActivationCohortRow, ActivationSummary, RetentionCurvePoint } from '@budget/shared-types';
export declare const CURVE_WEEKS = 13;
export interface ActivationSignup {
    userId: string;
    createdAt: Date;
    lastSyncAt: Date | null;
}
export interface FirstTransaction {
    at: Date;
    source: string;
}
export interface ActivationReport {
    summary: ActivationSummary;
    cohorts: ActivationCohortRow[];
    channels: ActivationChannelRow[];
    curve: RetentionCurvePoint[];
}
export declare function inReportWindow(createdAt: Date, weeks: number, now: Date): boolean;
export declare function computeActivationReport(signups: ActivationSignup[], activeDays: Map<string, Set<string>>, firstTx: Map<string, FirstTransaction>, now: Date): ActivationReport;
