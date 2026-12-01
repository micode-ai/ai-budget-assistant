import { PrismaService } from '../../database/prisma.service';
import { CreateGroupSettlementDto } from './dto';
import type { GroupLedgerPorts } from './group-ledger-ports';
import type { GroupDetail } from '@budget/shared-types';
export declare class GroupSettlementsService {
    private readonly prisma;
    private readonly groups;
    constructor(prisma: PrismaService, groups: GroupLedgerPorts);
    create(groupId: string, memberId: string, dto: CreateGroupSettlementDto): Promise<GroupDetail>;
    void(groupId: string, memberId: string, settlementId: string): Promise<GroupDetail>;
}
