import type { SyncChange } from '@budget/shared-types';
import { SyncHandlerContext, SyncResult } from '../sync-types';
export declare function processPortfolioHoldingChange(ctx: SyncHandlerContext, accountId: string, userId: string, change: Extract<SyncChange, {
    entityType: 'portfolio_holding';
}>): Promise<SyncResult>;
