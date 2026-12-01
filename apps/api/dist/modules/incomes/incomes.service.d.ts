import { TransactionRevisionsService } from '../transaction-revisions/transaction-revisions.service';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { CreateIncomeDto, UpdateIncomeDto, IncomeFiltersDto } from './dto';
import { GamificationService } from '../gamification/gamification.service';
import { FamilyFeedService } from '../family-feed/family-feed.service';
import { WalletCurrencyService } from '../wallet/wallet-currency.service';
import { GroupBudgetMirrorService } from '../groups/group-budget-mirror.service';
declare const incomeInclude: {
    category: true;
    incomeTags: {
        where: {
            isDeleted: false;
        };
        include: {
            tag: true;
        };
    };
    projectIncomes: {
        where: {
            isDeleted: false;
        };
        include: {
            project: true;
        };
    };
    user: {
        select: {
            name: true;
        };
    };
    createdByOAuthClient: {
        select: {
            clientId: true;
            name: true;
        };
    };
};
type IncomeWithRelations = Prisma.IncomeGetPayload<{
    include: typeof incomeInclude;
}>;
type IncomeResponse = Omit<IncomeWithRelations, 'user' | 'createdByOAuthClient' | 'createdByOAuthClientId'> & {
    createdByUserName: string | null;
    createdByApp: {
        id: string;
        name: string;
    } | null;
};
export declare class IncomesService {
    private readonly prisma;
    private readonly cache;
    private readonly gamificationService;
    private readonly familyFeed?;
    private readonly walletCurrency?;
    private readonly groupMirror?;
    private readonly revisions?;
    private readonly logger;
    constructor(prisma: PrismaService, cache: CacheService, gamificationService: GamificationService, familyFeed?: FamilyFeedService | undefined, walletCurrency?: WalletCurrencyService | undefined, groupMirror?: GroupBudgetMirrorService | undefined, revisions?: TransactionRevisionsService | undefined);
    private toIncomeResponse;
    private resolveCategoryId;
    create(accountId: string, userId: string, dto: CreateIncomeDto, opts?: {
        createdByOAuthClientId?: string;
    }): Promise<IncomeResponse | null>;
    createWithStatus(accountId: string, userId: string, dto: CreateIncomeDto, opts?: {
        createdByOAuthClientId?: string;
    }): Promise<{
        income: IncomeResponse | null;
        isNew: boolean;
    }>;
    findAll(accountId: string, filters: IncomeFiltersDto): Promise<{
        data: IncomeResponse[];
        pagination: {
            page: number;
            limit: number;
            total: number;
            totalPages: number;
            hasNext: boolean;
            hasPrev: boolean;
        };
    }>;
    findOne(accountId: string, id: string): Promise<IncomeResponse>;
    update(accountId: string, id: string, dto: UpdateIncomeDto, editorUserId?: string): Promise<IncomeResponse | null>;
    remove(accountId: string, id: string): Promise<{
        success: boolean;
    }>;
    getByClientId(accountId: string, clientId: string): Promise<{
        id: string;
        currencyCode: string;
        createdAt: Date;
        updatedAt: Date;
        amount: Prisma.Decimal;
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
    } | null>;
}
export {};
