import type { SyncChange } from '@budget/shared-types';
import { SyncHandlerContext, SyncResult } from '../sync-types';
type ChildChange = Extract<SyncChange, {
    entityType: 'child';
}>;
export declare function processChildChange(ctx: SyncHandlerContext, accountId: string, _userId: string, change: ChildChange): Promise<SyncResult>;
export {};
