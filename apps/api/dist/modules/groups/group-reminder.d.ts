export declare const REMINDER_MIN_BALANCE = 1;
export declare const REMINDER_INTERVAL_DAYS = 7;
export declare const REMINDER_MAX_PER_EPISODE = 4;
export interface ReminderState {
    balanceOpenSince: Date | null;
    balanceOpenSign: number | null;
    lastReminderAt: Date | null;
    reminderCount: number;
}
export interface ReminderStep {
    next: ReminderState;
    due: boolean;
}
export declare const CLOSED_STATE: ReminderState;
export declare function utcDay(d: Date): number;
export declare function sameUtcDay(a: Date | null | undefined, b: Date): boolean;
export declare function reminderSign(net: number): -1 | 0 | 1;
export declare function nextReminderState(prev: ReminderState, net: number, now: Date): ReminderStep;
export declare function reminderStateChanged(a: ReminderState, b: ReminderState): boolean;
export interface ReminderCandidate {
    userId: string;
    memberId: string;
    groupId: string;
    groupName: string;
    currencyCode: string;
    net: number;
    prev: ReminderState;
    fromMemberId?: string;
    toMemberId?: string;
}
export declare function pickPerUser(best: Map<string, ReminderCandidate>, c: ReminderCandidate): void;
