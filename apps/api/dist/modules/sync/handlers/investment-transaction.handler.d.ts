import type { SyncChange } from '@budget/shared-types';
import { SyncHandlerContext, SyncResult } from '../sync-types';
export declare function processInvestmentTransactionChange(ctx: SyncHandlerContext, accountId: string, userId: string, change: Extract<SyncChange, {
    entityType: 'investment_transaction';
}>): Promise<SyncResult>;
