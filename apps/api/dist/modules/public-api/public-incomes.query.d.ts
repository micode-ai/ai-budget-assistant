import type { PrismaService } from '../../database/prisma.service';
import type { ListPublicIncomesQueryDto } from './dto/public-income.dto';
import type { PublicIncomeRow } from './mappers/public-income.mapper';
export declare const PUBLIC_INCOME_SELECT: {
    id: true;
    amount: true;
    currencyCode: true;
    date: true;
    description: true;
    notes: true;
    source: true;
    isDebt: true;
    isDebtRepayment: true;
    isSplitReceivable: true;
    createdAt: true;
    updatedAt: true;
    category: {
        select: {
            id: true;
            name: true;
        };
    };
    linkedTransfer: {
        select: {
            id: true;
        };
    };
    createdByOAuthClient: {
        select: {
            clientId: true;
            name: true;
        };
    };
    incomeTags: {
        where: {
            isDeleted: false;
            tag: {
                isDeleted: false;
            };
        };
        orderBy: {
            createdAt: "asc";
        };
        select: {
            tag: {
                select: {
                    id: true;
                    name: true;
                };
            };
        };
    };
    projectIncomes: {
        where: {
            isDeleted: false;
            project: {
                isDeleted: false;
            };
        };
        orderBy: {
            createdAt: "asc";
        };
        take: number;
        select: {
            project: {
                select: {
                    id: true;
                    name: true;
                };
            };
        };
    };
};
export interface PublicIncomePage {
    rows: PublicIncomeRow[];
    nextCursor: string | null;
    hasMore: boolean;
}
type ListQuery = Pick<ListPublicIncomesQueryDto, 'date_from' | 'date_to' | 'category_id' | 'project_id' | 'search' | 'limit' | 'cursor'>;
export declare function listPublicIncomes(prisma: PrismaService, accountId: string, q: ListQuery): Promise<PublicIncomePage>;
export declare function getPublicIncome(prisma: PrismaService, accountId: string, id: string): Promise<PublicIncomeRow>;
export type PublicIncomeChange = {
    type: 'upsert';
    row: PublicIncomeRow;
} | {
    type: 'delete';
    id: string;
    deletedAt: Date;
};
export interface PublicIncomeChangesPage {
    changes: PublicIncomeChange[];
    nextCursor: string;
    hasMore: boolean;
}
export declare function listPublicIncomeChanges(prisma: PrismaService, accountId: string, q: {
    cursor?: string;
    limit?: number;
}): Promise<PublicIncomeChangesPage>;
export {};
