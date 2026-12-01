import type { SyncChange } from '@budget/shared-types';
import { SyncHandlerContext, SyncResult } from '../sync-types';
export declare function processIncomeChange(ctx: SyncHandlerContext, accountId: string, userId: string, change: Extract<SyncChange, {
    entityType: 'income';
}>): Promise<SyncResult>;
