import type { SyncChange } from '@budget/shared-types';
import { SyncHandlerContext, SyncResult } from '../sync-types';
export declare function processExpenseItemChange(ctx: SyncHandlerContext, accountId: string, userId: string, change: Extract<SyncChange, {
    entityType: 'expense_item';
}>): Promise<SyncResult>;
