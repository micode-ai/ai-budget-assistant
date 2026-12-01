import { PrismaService } from '../../database/prisma.service';
import type { GroupBudgetMirrorSupport } from './group-budget-mirror.support';
export declare class GroupBudgetMirrorTeardown {
    private readonly prisma;
    private readonly support;
    constructor(prisma: PrismaService, support: GroupBudgetMirrorSupport);
    teardownGroup(tx: any, groupId: string): Promise<void>;
    teardownMember(tx: any, memberId: string): Promise<void>;
    teardown(tx: any, memberId: string, userId: string, accountId: string): Promise<void>;
}
