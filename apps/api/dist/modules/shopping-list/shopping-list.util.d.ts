import { PrismaService } from '../../database/prisma.service';
export declare function resolveShoppingList(prisma: PrismaService, accountId: string, idOrClientId: string): Promise<{
    id: string;
    name: string;
    createdAt: Date;
    updatedAt: Date;
    guestToken: string | null;
    isDeleted: boolean;
    accountId: string;
    clientId: string;
    syncVersion: number;
    sortOrder: number;
    createdByUserId: string;
    isDefault: boolean;
    isArchived: boolean;
} | null>;
export declare function buildGuestListUrl(token: string): string;
