import { Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { NotificationsService } from '../notifications/notifications.service';
import { type CashLeg } from './group-budget-mirror';
import { type MirrorMember } from './group-budget-mirror.shared';
import type { GroupBudgetMirrorSupport } from './group-budget-mirror.support';
import type { CreateGroupCashLinkDto, GroupBudgetLinksView } from '@budget/shared-types';
export declare class GroupBudgetMirrorCashLinks {
    private readonly prisma;
    private readonly cache;
    private readonly support;
    private readonly logger;
    private readonly notifications?;
    constructor(prisma: PrismaService, cache: CacheService, support: GroupBudgetMirrorSupport, logger: Logger, notifications?: NotificationsService | undefined);
    syncCashLinks(m: MirrorMember, account: {
        id: string;
    }, legs: CashLeg[]): Promise<boolean>;
    private notifyForeignSuggestion;
    private legRef;
    private loadCandidates;
    private linkPair;
    getLinks(groupId: string, memberId: string, userId: string): Promise<GroupBudgetLinksView>;
    createLink(groupId: string, memberId: string, userId: string, dto: CreateGroupCashLinkDto): Promise<GroupBudgetLinksView>;
    acceptSuggestion(groupId: string, memberId: string, userId: string, suggestionId: string): Promise<GroupBudgetLinksView>;
    rejectSuggestion(groupId: string, memberId: string, userId: string, suggestionId: string): Promise<GroupBudgetLinksView>;
    unlink(groupId: string, memberId: string, userId: string, linkId: string): Promise<GroupBudgetLinksView>;
    private linkByHand;
}
