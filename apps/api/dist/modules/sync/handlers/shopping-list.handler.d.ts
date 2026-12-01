import type { SyncChange } from '@budget/shared-types';
import { SyncHandlerContext, SyncResult } from '../sync-types';
export declare function processShoppingListChange(ctx: SyncHandlerContext, accountId: string, userId: string, change: Extract<SyncChange, {
    entityType: 'shopping_list';
}>): Promise<SyncResult>;
