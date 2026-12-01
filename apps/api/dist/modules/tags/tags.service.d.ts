import { PrismaService } from '../../database/prisma.service';
import { CreateTagDto, UpdateTagDto } from './dto';
import { EmbeddingService } from '../ai/services/embedding.service';
export declare class TagsService {
    private prisma;
    private embeddingService;
    constructor(prisma: PrismaService, embeddingService: EmbeddingService);
    findAll(accountId: string): Promise<{
        id: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        isDeleted: boolean;
        accountId: string;
        icon: string | null;
        clientId: string | null;
        syncVersion: number;
        encryptedPayload: string | null;
        encryptionKeyVersion: number | null;
        color: string | null;
        embedding: import("@prisma/client/runtime/library").JsonValue | null;
        usageCount: number;
    }[]>;
    findOne(accountId: string, id: string): Promise<{
        id: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        isDeleted: boolean;
        accountId: string;
        icon: string | null;
        clientId: string | null;
        syncVersion: number;
        encryptedPayload: string | null;
        encryptionKeyVersion: number | null;
        color: string | null;
        embedding: import("@prisma/client/runtime/library").JsonValue | null;
        usageCount: number;
    }>;
    private resolveExpensePk;
    private resolveIncomePk;
    create(accountId: string, userId: string, dto: CreateTagDto): Promise<{
        id: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        isDeleted: boolean;
        accountId: string;
        icon: string | null;
        clientId: string | null;
        syncVersion: number;
        encryptedPayload: string | null;
        encryptionKeyVersion: number | null;
        color: string | null;
        embedding: import("@prisma/client/runtime/library").JsonValue | null;
        usageCount: number;
    }>;
    update(accountId: string, id: string, dto: UpdateTagDto): Promise<{
        id: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        isDeleted: boolean;
        accountId: string;
        icon: string | null;
        clientId: string | null;
        syncVersion: number;
        encryptedPayload: string | null;
        encryptionKeyVersion: number | null;
        color: string | null;
        embedding: import("@prisma/client/runtime/library").JsonValue | null;
        usageCount: number;
    }>;
    remove(accountId: string, id: string): Promise<{
        id: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        isDeleted: boolean;
        accountId: string;
        icon: string | null;
        clientId: string | null;
        syncVersion: number;
        encryptedPayload: string | null;
        encryptionKeyVersion: number | null;
        color: string | null;
        embedding: import("@prisma/client/runtime/library").JsonValue | null;
        usageCount: number;
    }>;
    addToExpense(accountId: string, tagId: string, expenseId: string): Promise<{
        success: boolean;
    }>;
    removeFromExpense(accountId: string, tagId: string, expenseId: string): Promise<{
        success: boolean;
    }>;
    addToIncome(accountId: string, tagId: string, incomeId: string): Promise<{
        success: boolean;
    }>;
    removeFromIncome(accountId: string, tagId: string, incomeId: string): Promise<{
        success: boolean;
    }>;
    getTagsForExpense(expenseId: string): Promise<{
        id: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        isDeleted: boolean;
        accountId: string;
        icon: string | null;
        clientId: string | null;
        syncVersion: number;
        encryptedPayload: string | null;
        encryptionKeyVersion: number | null;
        color: string | null;
        embedding: import("@prisma/client/runtime/library").JsonValue | null;
        usageCount: number;
    }[]>;
    getTagsForIncome(incomeId: string): Promise<{
        id: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        isDeleted: boolean;
        accountId: string;
        icon: string | null;
        clientId: string | null;
        syncVersion: number;
        encryptedPayload: string | null;
        encryptionKeyVersion: number | null;
        color: string | null;
        embedding: import("@prisma/client/runtime/library").JsonValue | null;
        usageCount: number;
    }[]>;
}
