import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../../database/prisma.service';
export declare const utcDay: (d: string) => Date;
export declare const CURSOR_ID: RegExp;
export declare function dateRangeFilter(from?: string, to?: string): Prisma.DateTimeFilter | undefined;
export declare function descriptionSearchWhere(search: string): {
    OR: ({
        description: {
            contains: string;
            mode: "insensitive";
        };
        notes?: undefined;
    } | {
        notes: {
            contains: string;
            mode: "insensitive";
        };
        description?: undefined;
    })[];
};
export declare function listCursorWhere(cursor: string): {
    OR: ({
        date: {
            lt: Date;
        };
        id?: undefined;
    } | {
        date: Date;
        id: {
            lt: string;
        };
    })[];
};
export declare function listPage<T extends {
    id: string;
    date: Date;
}>(fetched: T[], limit: number): {
    page: T[];
    hasMore: boolean;
    nextCursor: string | null;
};
export declare const ISO_MS: RegExp;
export declare const FEED_CURSOR_ID: RegExp;
export declare const START_CURSOR_PARTS: string[];
export declare const PUBLIC_CHANGES_SAFETY_LAG_MS = 10000;
export declare function feedAfterWhere(cursor: string): {
    OR: ({
        updatedAt: {
            gt: Date;
        };
        id?: undefined;
    } | {
        updatedAt: Date;
        id: {
            gt: string;
        };
    })[];
};
export declare function feedHorizon(prisma: PrismaService): Promise<Date>;
export declare function feedPage<T extends {
    id: string;
    updatedAt: Date;
}>(fetched: T[], limit: number, inputCursor: string | undefined): {
    page: T[];
    hasMore: boolean;
    nextCursor: string;
};
