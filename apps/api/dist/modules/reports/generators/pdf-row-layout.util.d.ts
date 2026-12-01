export interface RowLayoutOptions {
    startY: number;
    minHeight: number;
    pageBottom: number;
    pageTopY: number;
}
export interface PlannedRow<T> {
    row: T;
    y: number;
    page: number;
    height: number;
}
export declare function planTransactionRows<T>(rows: T[], measure: (row: T) => number, opts: RowLayoutOptions): PlannedRow<T>[];
