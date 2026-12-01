import { AttributableExpense } from './category-attribution';
export declare const EXCLUDE_REFUND_INCOME: {
    AND: {
        OR: ({
            refundOfExpenseId: null;
            refundOfExpense?: undefined;
        } | {
            refundOfExpense: {
                isDeleted: boolean;
            };
            refundOfExpenseId?: undefined;
        })[];
    }[];
};
export declare const NETTING_REFUND_WHERE: {
    readonly refundOfExpenseId: {
        readonly not: null;
    };
    readonly refundOfExpense: {
        readonly isDeleted: false;
    };
};
export interface RefundRow {
    amount: unknown;
    date?: Date;
    currencyCode?: string;
    refundOfExpense?: AttributableExpense | null;
}
export interface RefundPart {
    categoryId?: string;
    categoryName: string;
    amount: number;
}
export declare function attributeRefund(refund: RefundRow): RefundPart[];
export declare function sumRefunds(refunds: readonly RefundRow[], categorySet?: ReadonlySet<string>): number;
export declare function netOfRefunds(spent: number, refunded: number): number;
type RefundDb = {
    income: {
        findMany: (args: any) => Promise<any[]>;
    };
};
export declare function loadRefundsInRange(db: RefundDb, accountId: string, range: {
    gte: Date;
    lte?: Date;
    lt?: Date;
}, currencyCode?: string): Promise<RefundRow[]>;
export declare function sumRefundsForExpenses(db: {
    income: {
        aggregate: (args: any) => Promise<any>;
    };
}, accountId: string, expenseWhere: Record<string, unknown>, range: {
    gte: Date;
    lte: Date;
}, currencyCode: string): Promise<number>;
export {};
