import { PrismaService } from '../../database/prisma.service';
import { GroupBudgetMirrorService } from './group-budget-mirror.service';
export interface MergeOutcome {
    fromMemberId: string;
    intoMemberId: string;
}
export declare class GroupMergeService {
    private readonly prisma;
    private readonly mirror?;
    private readonly logger;
    constructor(prisma: PrismaService, mirror?: GroupBudgetMirrorService | undefined);
    merge(groupId: string, actorMemberId: string, memberId: string, intoMemberId: string): Promise<MergeOutcome>;
    private afterCommit;
    mergeViaLinkCode(groupId: string, callerMemberId: string, guestMemberId: string, claimTokenHash: string): Promise<MergeOutcome>;
    private ledgerNet;
    private run;
}
