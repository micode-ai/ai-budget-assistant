import { Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { type Eligibility, type LegData, type MirrorMember } from './group-budget-mirror.shared';
import type { GroupBudgetMirrorPauseReason, GroupBudgetMirrorView } from '@budget/shared-types';
export declare class GroupBudgetMirrorSupport {
    private readonly prisma;
    private readonly cache;
    private readonly logger;
    constructor(prisma: PrismaService, cache: CacheService, logger: Logger);
    checkAccount(userId: string, accountId: string): Promise<Eligibility>;
    refuse(reason: GroupBudgetMirrorPauseReason): never;
    mirrorMember(memberId: string): Promise<MirrorMember | null>;
    bustCaches(accountId: string): void;
    loadLegs(m: MirrorMember): Promise<LegData>;
    writableMirror(groupId: string, memberId: string, userId: string): Promise<MirrorMember>;
    viewOf(groupId: string, memberId: string, userId: string): Promise<GroupBudgetMirrorView>;
}
