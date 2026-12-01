import { PrismaService } from '../../database/prisma.service';
import { AccountsService } from './accounts.service';
import { UpdateMemberRoleDto } from './dto';
import type { AccountMemberPaymentInfoDto } from '@budget/shared-types';
export declare class AccountMembersService {
    private readonly prisma;
    private readonly accountsService;
    constructor(prisma: PrismaService, accountsService: AccountsService);
    getMembers(accountId: string, userId: string): Promise<({
        user: {
            id: string;
            name: string;
            email: string;
        };
    } & {
        id: string;
        paymentMethod: import(".prisma/client").$Enums.SettleMethod | null;
        paymentHandle: string | null;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        accountId: string;
        role: import(".prisma/client").$Enums.AccountRole;
        joinedAt: Date;
    })[]>;
    updateMemberRole(accountId: string, memberId: string, userId: string, dto: UpdateMemberRoleDto): Promise<{
        user: {
            id: string;
            name: string;
            email: string;
        };
    } & {
        id: string;
        paymentMethod: import(".prisma/client").$Enums.SettleMethod | null;
        paymentHandle: string | null;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        accountId: string;
        role: import(".prisma/client").$Enums.AccountRole;
        joinedAt: Date;
    }>;
    removeMember(accountId: string, memberId: string, userId: string): Promise<{
        success: boolean;
    }>;
    leaveAccount(accountId: string, userId: string): Promise<{
        success: boolean;
    }>;
    updatePaymentInfo(accountId: string, userId: string, dto: AccountMemberPaymentInfoDto): Promise<{
        paymentMethod: import("@budget/shared-types").SettleMethod;
        paymentHandle: string;
    }>;
}
