import type { SyncChange } from '@budget/shared-types';
import { SyncHandlerContext, SyncResult } from '../sync-types';
export declare function processTripExpenseShareChange(ctx: SyncHandlerContext, accountId: string, _userId: string, change: Extract<SyncChange, {
    entityType: 'tripExpenseShare';
}>): Promise<SyncResult>;
