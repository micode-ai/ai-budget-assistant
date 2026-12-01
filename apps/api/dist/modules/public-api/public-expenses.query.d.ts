import type { PrismaService } from '../../database/prisma.service';
import { type ListPublicExpensesQueryDto } from './dto/public-expense.dto';
import type { PublicExpenseRow } from './mappers/public-expense.mapper';
export { CURSOR_ID, FEED_CURSOR_ID, ISO_MS, PUBLIC_CHANGES_SAFETY_LAG_MS, START_CURSOR_PARTS, utcDay, } from './list-feed.util';
export declare const PUBLIC_EXPENSE_SELECT: {
    id: true;
    userId: true;
    amount: true;
    currencyCode: true;
    date: true;
    time: true;
    categoryId: true;
    description: true;
    merchant: true;
    notes: true;
    locationLat: true;
    locationLng: true;
    locationName: true;
    discountAmount: true;
    depositAmount: true;
    isDebt: true;
    isDebtRepayment: true;
    isSplitReceivable: true;
    isRecurring: true;
    source: true;
    createdAt: true;
    updatedAt: true;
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
    expenseTags: {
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
    projectExpenses: {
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
    categorySplits: {
        where: {
            isDeleted: false;
        };
        orderBy: {
            createdAt: "asc";
        };
        select: {
            categoryId: true;
            amount: true;
        };
    };
};
export declare const PUBLIC_EXPENSE_DETAIL_SELECT: {
    items: {
        where: {
            isDeleted: false;
        };
        orderBy: {
            sortOrder: "asc";
        };
        select: {
            id: true;
            description: true;
            quantity: true;
            unitPrice: true;
            totalPrice: true;
            lineDiscount: true;
            categoryId: true;
        };
    };
    id: true;
    userId: true;
    amount: true;
    currencyCode: true;
    date: true;
    time: true;
    categoryId: true;
    description: true;
    merchant: true;
    notes: true;
    locationLat: true;
    locationLng: true;
    locationName: true;
    discountAmount: true;
    depositAmount: true;
    isDebt: true;
    isDebtRepayment: true;
    isSplitReceivable: true;
    isRecurring: true;
    source: true;
    createdAt: true;
    updatedAt: true;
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
    expenseTags: {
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
    projectExpenses: {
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
    categorySplits: {
        where: {
            isDeleted: false;
        };
        orderBy: {
            createdAt: "asc";
        };
        select: {
            categoryId: true;
            amount: true;
        };
    };
};
export interface PublicExpensePage {
    rows: PublicExpenseRow[];
    nextCursor: string | null;
    hasMore: boolean;
}
export type PublicExpenseListQuery = ListQuery;
type ListQuery = Pick<ListPublicExpensesQueryDto, 'date_from' | 'date_to' | 'category_id' | 'merchant' | 'project_id' | 'search' | 'limit' | 'cursor'> & {
    min_amount?: string;
    max_amount?: string;
};
export declare function listPublicExpenses(prisma: PrismaService, accountId: string, q: ListQuery): Promise<PublicExpensePage>;
export declare function getPublicExpense(prisma: PrismaService, accountId: string, id: string): Promise<PublicExpenseRow>;
export type PublicExpenseChange = {
    type: 'upsert';
    row: PublicExpenseRow;
} | {
    type: 'delete';
    id: string;
    deletedAt: Date;
};
export interface PublicExpenseChangesPage {
    changes: PublicExpenseChange[];
    nextCursor: string;
    hasMore: boolean;
}
export declare function listPublicExpenseChanges(prisma: PrismaService, accountId: string, q: {
    cursor?: string;
    limit?: number;
}): Promise<PublicExpenseChangesPage>;
export interface PublicReceiptFile {
    id: string;
    bytes: Buffer;
    contentType: string;
    extension: string;
}
export declare function getPublicReceipt(prisma: PrismaService, accountId: string, id: string): Promise<PublicReceiptFile>;
export declare function attachReceiptFlags<T extends {
    id: string;
}>(prisma: PrismaService, accountId: string, rows: T[]): Promise<Array<T & {
    hasReceipt: boolean;
}>>;
