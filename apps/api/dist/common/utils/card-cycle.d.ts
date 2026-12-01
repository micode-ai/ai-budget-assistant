export interface CardCycle {
    start: Date;
    end: Date;
}
export declare function clampDay(year: number, monthIndex: number, day: number): number;
export declare function currentCycle(today: Date, statementDay: number): CardCycle;
export declare function lastClosedCycle(today: Date, statementDay: number): CardCycle;
export declare function nextDueDate(statementDate: Date, dueDay: number): Date;
export declare function daysUntil(from: Date, to: Date): number;
