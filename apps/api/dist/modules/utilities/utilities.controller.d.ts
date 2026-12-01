import { UtilitiesService } from './utilities.service';
import { UpsertUtilityReadingDto } from './dto';
import { AuthenticatedRequest } from '../../common/types';
export declare class UtilitiesController {
    private readonly utilities;
    constructor(utilities: UtilitiesService);
    summary(req: AuthenticatedRequest, property?: string): Promise<import("@budget/shared-types").UtilitySummary>;
    reading(req: AuthenticatedRequest, expenseId: string): Promise<{
        id: string;
        createdAt: Date;
        accountId: string;
        unit: string;
        kind: string;
        expenseId: string;
        unitPrice: import("@prisma/client/runtime/library").Decimal;
        consumption: import("@prisma/client/runtime/library").Decimal;
        propertyLabel: string | null;
    } | null>;
    upsert(req: AuthenticatedRequest, expenseId: string, dto: UpsertUtilityReadingDto): Promise<{
        id: string;
        createdAt: Date;
        accountId: string;
        unit: string;
        kind: string;
        expenseId: string;
        unitPrice: import("@prisma/client/runtime/library").Decimal;
        consumption: import("@prisma/client/runtime/library").Decimal;
        propertyLabel: string | null;
    }>;
    remove(req: AuthenticatedRequest, expenseId: string): Promise<{
        success: boolean;
    }>;
}
