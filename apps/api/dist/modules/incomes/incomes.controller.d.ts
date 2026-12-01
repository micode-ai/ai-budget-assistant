import { TransactionRevisionsService } from '../transaction-revisions/transaction-revisions.service';
import { IncomesService } from './incomes.service';
import { IncomeBulkService } from './income-bulk.service';
import { IncomeRefundService } from './income-refund.service';
import { LinkRefundDto } from './dto/link-refund.dto';
import { CreateIncomeDto, UpdateIncomeDto, IncomeFiltersDto, BulkUpdateIncomesDto } from './dto';
import { AuthenticatedRequest } from '../../common/types';
export declare class IncomesController {
    private readonly incomesService;
    private readonly incomeBulkService;
    private readonly revisionsService;
    private readonly refundService;
    constructor(incomesService: IncomesService, incomeBulkService: IncomeBulkService, revisionsService: TransactionRevisionsService, refundService: IncomeRefundService);
    create(req: AuthenticatedRequest, dto: CreateIncomeDto): Promise<(Omit<{
        user: {
            name: string;
        };
        category: {
            type: string;
            id: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
            userId: string | null;
            isDeleted: boolean;
            accountId: string | null;
            icon: string | null;
            clientId: string | null;
            syncVersion: number;
            encryptedPayload: string | null;
            encryptionKeyVersion: number | null;
            color: string | null;
            coicopDivision: string | null;
            coicopSource: string | null;
            systemKey: string | null;
            nameCustomized: boolean;
            isSystem: boolean;
            parentId: string | null;
            embedding: import("@prisma/client/runtime/library").JsonValue | null;
        } | null;
        createdByOAuthClient: {
            name: string;
            clientId: string;
        } | null;
        incomeTags: ({
            tag: {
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
            };
        } & {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            isDeleted: boolean;
            syncVersion: number;
            tagId: string;
            incomeId: string;
        })[];
        projectIncomes: ({
            project: {
                id: string;
                name: string;
                currencyCode: string | null;
                createdAt: Date;
                updatedAt: Date;
                budget: import("@prisma/client/runtime/library").Decimal | null;
                startDate: Date | null;
                endDate: Date | null;
                description: string | null;
                isDeleted: boolean;
                accountId: string;
                icon: string | null;
                clientId: string;
                syncVersion: number;
                encryptedPayload: string | null;
                encryptionKeyVersion: number | null;
                color: string | null;
                embedding: import("@prisma/client/runtime/library").JsonValue | null;
                isArchived: boolean;
            };
        } & {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            isDeleted: boolean;
            syncVersion: number;
            projectId: string;
            incomeId: string;
        })[];
    } & {
        id: string;
        currencyCode: string;
        createdAt: Date;
        updatedAt: Date;
        amount: import("@prisma/client/runtime/library").Decimal;
        categoryId: string | null;
        source: string;
        userId: string;
        description: string | null;
        isDeleted: boolean;
        accountId: string;
        date: Date;
        clientId: string;
        notes: string | null;
        externalRef: string | null;
        importBatchId: string | null;
        isDebt: boolean;
        isDebtRepayment: boolean;
        debtContactName: string | null;
        debtDueDate: Date | null;
        isSplitReceivable: boolean;
        syncVersion: number;
        encryptedPayload: string | null;
        encryptionKeyVersion: number | null;
        createdByOAuthClientId: string | null;
        relatedDebtExpenseId: string | null;
        childBenefitChildId: string | null;
        refundOfExpenseId: string | null;
    }, "user" | "createdByOAuthClientId" | "createdByOAuthClient"> & {
        createdByUserName: string | null;
        createdByApp: {
            id: string;
            name: string;
        } | null;
    }) | null>;
    findAll(req: AuthenticatedRequest, filters: IncomeFiltersDto): Promise<{
        data: (Omit<{
            user: {
                name: string;
            };
            category: {
                type: string;
                id: string;
                name: string;
                createdAt: Date;
                updatedAt: Date;
                userId: string | null;
                isDeleted: boolean;
                accountId: string | null;
                icon: string | null;
                clientId: string | null;
                syncVersion: number;
                encryptedPayload: string | null;
                encryptionKeyVersion: number | null;
                color: string | null;
                coicopDivision: string | null;
                coicopSource: string | null;
                systemKey: string | null;
                nameCustomized: boolean;
                isSystem: boolean;
                parentId: string | null;
                embedding: import("@prisma/client/runtime/library").JsonValue | null;
            } | null;
            createdByOAuthClient: {
                name: string;
                clientId: string;
            } | null;
            incomeTags: ({
                tag: {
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
                };
            } & {
                id: string;
                createdAt: Date;
                updatedAt: Date;
                isDeleted: boolean;
                syncVersion: number;
                tagId: string;
                incomeId: string;
            })[];
            projectIncomes: ({
                project: {
                    id: string;
                    name: string;
                    currencyCode: string | null;
                    createdAt: Date;
                    updatedAt: Date;
                    budget: import("@prisma/client/runtime/library").Decimal | null;
                    startDate: Date | null;
                    endDate: Date | null;
                    description: string | null;
                    isDeleted: boolean;
                    accountId: string;
                    icon: string | null;
                    clientId: string;
                    syncVersion: number;
                    encryptedPayload: string | null;
                    encryptionKeyVersion: number | null;
                    color: string | null;
                    embedding: import("@prisma/client/runtime/library").JsonValue | null;
                    isArchived: boolean;
                };
            } & {
                id: string;
                createdAt: Date;
                updatedAt: Date;
                isDeleted: boolean;
                syncVersion: number;
                projectId: string;
                incomeId: string;
            })[];
        } & {
            id: string;
            currencyCode: string;
            createdAt: Date;
            updatedAt: Date;
            amount: import("@prisma/client/runtime/library").Decimal;
            categoryId: string | null;
            source: string;
            userId: string;
            description: string | null;
            isDeleted: boolean;
            accountId: string;
            date: Date;
            clientId: string;
            notes: string | null;
            externalRef: string | null;
            importBatchId: string | null;
            isDebt: boolean;
            isDebtRepayment: boolean;
            debtContactName: string | null;
            debtDueDate: Date | null;
            isSplitReceivable: boolean;
            syncVersion: number;
            encryptedPayload: string | null;
            encryptionKeyVersion: number | null;
            createdByOAuthClientId: string | null;
            relatedDebtExpenseId: string | null;
            childBenefitChildId: string | null;
            refundOfExpenseId: string | null;
        }, "user" | "createdByOAuthClientId" | "createdByOAuthClient"> & {
            createdByUserName: string | null;
            createdByApp: {
                id: string;
                name: string;
            } | null;
        })[];
        pagination: {
            page: number;
            limit: number;
            total: number;
            totalPages: number;
            hasNext: boolean;
            hasPrev: boolean;
        };
    }>;
    bulkUpdate(req: AuthenticatedRequest, dto: BulkUpdateIncomesDto): Promise<{
        updated: number;
    }>;
    refundCandidates(req: AuthenticatedRequest, id: string): Promise<{
        id: string;
        description: string | null;
        merchant: string | null;
        amount: number;
        currencyCode: string;
        date: string;
        categoryId: string | null;
        refundedAmount: number;
        refundableAmount: number;
        score: number;
    }[]>;
    linkRefund(req: AuthenticatedRequest, id: string, dto: LinkRefundDto): Promise<{
        id: string;
        currencyCode: string;
        createdAt: Date;
        updatedAt: Date;
        amount: import("@prisma/client/runtime/library").Decimal;
        categoryId: string | null;
        source: string;
        userId: string;
        description: string | null;
        isDeleted: boolean;
        accountId: string;
        date: Date;
        clientId: string;
        notes: string | null;
        externalRef: string | null;
        importBatchId: string | null;
        isDebt: boolean;
        isDebtRepayment: boolean;
        debtContactName: string | null;
        debtDueDate: Date | null;
        isSplitReceivable: boolean;
        syncVersion: number;
        encryptedPayload: string | null;
        encryptionKeyVersion: number | null;
        createdByOAuthClientId: string | null;
        relatedDebtExpenseId: string | null;
        childBenefitChildId: string | null;
        refundOfExpenseId: string | null;
    }>;
    unlinkRefund(req: AuthenticatedRequest, id: string): Promise<{
        id: string;
        currencyCode: string;
        createdAt: Date;
        updatedAt: Date;
        amount: import("@prisma/client/runtime/library").Decimal;
        categoryId: string | null;
        source: string;
        userId: string;
        description: string | null;
        isDeleted: boolean;
        accountId: string;
        date: Date;
        clientId: string;
        notes: string | null;
        externalRef: string | null;
        importBatchId: string | null;
        isDebt: boolean;
        isDebtRepayment: boolean;
        debtContactName: string | null;
        debtDueDate: Date | null;
        isSplitReceivable: boolean;
        syncVersion: number;
        encryptedPayload: string | null;
        encryptionKeyVersion: number | null;
        createdByOAuthClientId: string | null;
        relatedDebtExpenseId: string | null;
        childBenefitChildId: string | null;
        refundOfExpenseId: string | null;
    }>;
    revisions(req: AuthenticatedRequest, id: string): Promise<{
        id: string;
        userId: string | null;
        userName: string | null;
        createdAt: Date;
        changes: Record<string, {
            from: unknown;
            to: unknown;
        }>;
    }[]>;
    findOne(req: AuthenticatedRequest, id: string): Promise<Omit<{
        user: {
            name: string;
        };
        category: {
            type: string;
            id: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
            userId: string | null;
            isDeleted: boolean;
            accountId: string | null;
            icon: string | null;
            clientId: string | null;
            syncVersion: number;
            encryptedPayload: string | null;
            encryptionKeyVersion: number | null;
            color: string | null;
            coicopDivision: string | null;
            coicopSource: string | null;
            systemKey: string | null;
            nameCustomized: boolean;
            isSystem: boolean;
            parentId: string | null;
            embedding: import("@prisma/client/runtime/library").JsonValue | null;
        } | null;
        createdByOAuthClient: {
            name: string;
            clientId: string;
        } | null;
        incomeTags: ({
            tag: {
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
            };
        } & {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            isDeleted: boolean;
            syncVersion: number;
            tagId: string;
            incomeId: string;
        })[];
        projectIncomes: ({
            project: {
                id: string;
                name: string;
                currencyCode: string | null;
                createdAt: Date;
                updatedAt: Date;
                budget: import("@prisma/client/runtime/library").Decimal | null;
                startDate: Date | null;
                endDate: Date | null;
                description: string | null;
                isDeleted: boolean;
                accountId: string;
                icon: string | null;
                clientId: string;
                syncVersion: number;
                encryptedPayload: string | null;
                encryptionKeyVersion: number | null;
                color: string | null;
                embedding: import("@prisma/client/runtime/library").JsonValue | null;
                isArchived: boolean;
            };
        } & {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            isDeleted: boolean;
            syncVersion: number;
            projectId: string;
            incomeId: string;
        })[];
    } & {
        id: string;
        currencyCode: string;
        createdAt: Date;
        updatedAt: Date;
        amount: import("@prisma/client/runtime/library").Decimal;
        categoryId: string | null;
        source: string;
        userId: string;
        description: string | null;
        isDeleted: boolean;
        accountId: string;
        date: Date;
        clientId: string;
        notes: string | null;
        externalRef: string | null;
        importBatchId: string | null;
        isDebt: boolean;
        isDebtRepayment: boolean;
        debtContactName: string | null;
        debtDueDate: Date | null;
        isSplitReceivable: boolean;
        syncVersion: number;
        encryptedPayload: string | null;
        encryptionKeyVersion: number | null;
        createdByOAuthClientId: string | null;
        relatedDebtExpenseId: string | null;
        childBenefitChildId: string | null;
        refundOfExpenseId: string | null;
    }, "user" | "createdByOAuthClientId" | "createdByOAuthClient"> & {
        createdByUserName: string | null;
        createdByApp: {
            id: string;
            name: string;
        } | null;
    }>;
    update(req: AuthenticatedRequest, id: string, dto: UpdateIncomeDto): Promise<(Omit<{
        user: {
            name: string;
        };
        category: {
            type: string;
            id: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
            userId: string | null;
            isDeleted: boolean;
            accountId: string | null;
            icon: string | null;
            clientId: string | null;
            syncVersion: number;
            encryptedPayload: string | null;
            encryptionKeyVersion: number | null;
            color: string | null;
            coicopDivision: string | null;
            coicopSource: string | null;
            systemKey: string | null;
            nameCustomized: boolean;
            isSystem: boolean;
            parentId: string | null;
            embedding: import("@prisma/client/runtime/library").JsonValue | null;
        } | null;
        createdByOAuthClient: {
            name: string;
            clientId: string;
        } | null;
        incomeTags: ({
            tag: {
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
            };
        } & {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            isDeleted: boolean;
            syncVersion: number;
            tagId: string;
            incomeId: string;
        })[];
        projectIncomes: ({
            project: {
                id: string;
                name: string;
                currencyCode: string | null;
                createdAt: Date;
                updatedAt: Date;
                budget: import("@prisma/client/runtime/library").Decimal | null;
                startDate: Date | null;
                endDate: Date | null;
                description: string | null;
                isDeleted: boolean;
                accountId: string;
                icon: string | null;
                clientId: string;
                syncVersion: number;
                encryptedPayload: string | null;
                encryptionKeyVersion: number | null;
                color: string | null;
                embedding: import("@prisma/client/runtime/library").JsonValue | null;
                isArchived: boolean;
            };
        } & {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            isDeleted: boolean;
            syncVersion: number;
            projectId: string;
            incomeId: string;
        })[];
    } & {
        id: string;
        currencyCode: string;
        createdAt: Date;
        updatedAt: Date;
        amount: import("@prisma/client/runtime/library").Decimal;
        categoryId: string | null;
        source: string;
        userId: string;
        description: string | null;
        isDeleted: boolean;
        accountId: string;
        date: Date;
        clientId: string;
        notes: string | null;
        externalRef: string | null;
        importBatchId: string | null;
        isDebt: boolean;
        isDebtRepayment: boolean;
        debtContactName: string | null;
        debtDueDate: Date | null;
        isSplitReceivable: boolean;
        syncVersion: number;
        encryptedPayload: string | null;
        encryptionKeyVersion: number | null;
        createdByOAuthClientId: string | null;
        relatedDebtExpenseId: string | null;
        childBenefitChildId: string | null;
        refundOfExpenseId: string | null;
    }, "user" | "createdByOAuthClientId" | "createdByOAuthClient"> & {
        createdByUserName: string | null;
        createdByApp: {
            id: string;
            name: string;
        } | null;
    }) | null>;
    remove(req: AuthenticatedRequest, id: string): Promise<{
        success: boolean;
    }>;
}
