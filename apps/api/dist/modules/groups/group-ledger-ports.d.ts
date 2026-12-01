import type { Prisma } from '@prisma/client';
import type { GroupDetail } from '@budget/shared-types';
export interface GroupActor {
    id: string;
    userId: string | null;
    isOwner: boolean;
}
export interface GroupLedgerPorts {
    resolveActor(groupId: string, memberId: string): Promise<GroupActor>;
    assertLiveMembers(groupId: string, ids: string[], db?: Prisma.TransactionClient): Promise<void>;
    lockGroup(tx: Prisma.TransactionClient, groupId: string, bump?: boolean): Promise<void>;
    loadState(groupId: string): Promise<{
        ledger: {
            balances: {
                memberId: string;
                netAmount: number;
            }[];
        };
    }>;
    getDetail(groupId: string, memberId: string): Promise<GroupDetail>;
    notifyActivity(groupId: string, actorMemberId: string): void;
    afterLedgerWrite(groupId: string): void;
}
