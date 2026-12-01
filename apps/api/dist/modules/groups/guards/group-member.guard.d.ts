import { CanActivate, ExecutionContext } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import type { AuthenticatedRequest } from '../../../common/types';
export interface GroupRequestMember {
    id: string;
    userId: string | null;
    group: {
        id: string;
        ownerUserId: string | null;
        status: 'active' | 'archived';
    };
}
export interface GroupRequest extends AuthenticatedRequest {
    groupId: string;
    groupMember: GroupRequestMember;
}
export declare class GroupMemberGuard implements CanActivate {
    private readonly prisma;
    constructor(prisma: PrismaService);
    canActivate(context: ExecutionContext): Promise<boolean>;
}
