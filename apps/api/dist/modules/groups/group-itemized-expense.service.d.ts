import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { GroupFxService } from './group-fx.service';
import { CreateGroupExpenseDto, UpdateGroupExpenseDto } from './dto';
import type { GroupLedgerPorts } from './group-ledger-ports';
import type { GroupDetail } from '@budget/shared-types';
type GroupExpenseRow = Prisma.GroupExpenseGetPayload<object>;
export declare class GroupItemizedExpenseService {
    private readonly prisma;
    private readonly groups;
    private readonly fx;
    constructor(prisma: PrismaService, groups: GroupLedgerPorts, fx: GroupFxService);
    private linesRejected;
    create(groupId: string, actorId: string, dto: CreateGroupExpenseDto): Promise<GroupDetail>;
    private planItemizedUpdate;
    update(groupId: string, actorId: string, expense: GroupExpenseRow, dto: UpdateGroupExpenseDto): Promise<GroupDetail>;
}
export {};
