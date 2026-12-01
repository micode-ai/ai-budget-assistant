import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { GroupsService } from './groups.service';
import { GroupBudgetMirrorService } from './group-budget-mirror.service';
import { type ManagedClaimEntry } from './group-items';
import type { GroupExpenseItemsView } from '@budget/shared-types';
export declare const GUEST_OPEN_RECEIPTS = 5;
export declare const CLAIM_CHANGE_LIMIT = 10;
export declare const CLAIM_CHANGE_WINDOW_MS: number;
export interface GuestClaimExpense {
    id: string;
    description: string;
    amount: number;
    itemCurrency: string;
    paidByMemberId: string;
    claimsOpenUntil: string;
    myTotal: number;
    lines: {
        id: string;
        name: string;
        price: number;
        claimants: number;
        handSplit: boolean;
        mine: boolean;
        myPart: number;
    }[];
}
export declare class GroupItemsService {
    private readonly prisma;
    private readonly groups;
    private readonly cache;
    private readonly mirror?;
    private readonly logger;
    constructor(prisma: PrismaService, groups: GroupsService, cache: CacheService, mirror?: GroupBudgetMirrorService | undefined);
    private chargeClaimChange;
    private dropRemovedClaims;
    private findItemized;
    private rows;
    private billTotal;
    getItems(groupId: string, memberId: string, expenseId: string): Promise<GroupExpenseItemsView>;
    listOpenForGuest(groupId: string, viewerMemberId: string | null): Promise<GuestClaimExpense[]>;
    private mutate;
    private closed;
    setMyClaims(groupId: string, actorMemberId: string, expenseId: string, checked: string[], opts?: {
        scope?: string[];
        strict?: boolean;
        skipHandSplit?: boolean;
    }): Promise<GroupExpenseItemsView>;
    setClaims(groupId: string, actorMemberId: string, expenseId: string, entries: ManagedClaimEntry[]): Promise<GroupExpenseItemsView>;
    closeClaims(groupId: string, actorMemberId: string, expenseId: string, reopen: boolean): Promise<GroupExpenseItemsView>;
}
