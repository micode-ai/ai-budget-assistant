import type { SyncChange } from '@budget/shared-types';
import { SyncHandlerContext, SyncResult } from '../sync-types';
type ExpenseChildChange = Extract<SyncChange, {
    entityType: 'expense_child';
}>;
export declare function processExpenseChildChange(ctx: SyncHandlerContext, accountId: string, _userId: string, change: ExpenseChildChange): Promise<SyncResult>;
export {};
