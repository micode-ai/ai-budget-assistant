import { PrismaService } from '../../database/prisma.service';
import type { AccountGroupDto, UpsertAccountGroupDto } from '@budget/shared-types';
export declare const MAX_GROUPS_PER_USER = 20;
export declare class AccountGroupsService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    private memberIds;
    private toDto;
    private checkedAccountIds;
    private findOwned;
    list(userId: string): Promise<AccountGroupDto[]>;
    create(userId: string, dto: UpsertAccountGroupDto): Promise<AccountGroupDto>;
    update(userId: string, id: string, dto: UpsertAccountGroupDto): Promise<AccountGroupDto>;
    remove(userId: string, id: string): Promise<void>;
    resolveAccountIds(userId: string, id: string): Promise<string[]>;
}
