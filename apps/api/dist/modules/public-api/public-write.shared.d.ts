import { PrismaService } from '../../database/prisma.service';
import { type PublicCategoryType } from './public-categories.query';
import type { PublicApiRequest } from './public-api.types';
export interface PublicWriteContext {
    accountId: string;
    userId: string;
    clientDbId: string;
}
export declare function parseIdempotencyKey(raw: string | string[] | undefined): string;
export declare function assertReferencesBelongToAccount(prisma: PrismaService, accountId: string, refs: {
    category_id?: string | null;
    tag_ids?: string[];
    project_id?: string | null;
}, opts?: {
    categoryType?: PublicCategoryType;
}): Promise<void>;
export declare function fetchAccountCurrency(prisma: PrismaService, accountId: string): Promise<string>;
export declare function writeContext(req: PublicApiRequest): PublicWriteContext;
