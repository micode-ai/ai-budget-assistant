import { TagsService } from './tags.service';
import { CreateTagDto, UpdateTagDto } from './dto';
import { AuthenticatedRequest } from '../../common/types';
export declare class TagsController {
    private readonly tagsService;
    constructor(tagsService: TagsService);
    findAll(req: AuthenticatedRequest): Promise<{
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
    create(req: AuthenticatedRequest, createTagDto: CreateTagDto): Promise<{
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
    update(req: AuthenticatedRequest, id: string, updateTagDto: UpdateTagDto): Promise<{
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
    remove(req: AuthenticatedRequest, id: string): Promise<{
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
    addToExpense(req: AuthenticatedRequest, id: string, expenseId: string): Promise<{
        success: boolean;
    }>;
    removeFromExpense(req: AuthenticatedRequest, id: string, expenseId: string): Promise<{
        success: boolean;
    }>;
}
