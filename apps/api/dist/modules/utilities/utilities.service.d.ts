import type { UtilitySummary } from '@budget/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
import { UpsertUtilityReadingDto } from './dto';
export declare class UtilitiesService {
    private readonly prisma;
    private readonly exchangeRateService;
    constructor(prisma: PrismaService, exchangeRateService: ExchangeRateService);
    private expenseWhere;
    findForExpense(accountId: string, expenseIdOrClientId: string): Promise<{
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
    upsert(accountId: string, expenseIdOrClientId: string, dto: UpsertUtilityReadingDto): Promise<{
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
    remove(accountId: string, expenseIdOrClientId: string): Promise<{
        success: boolean;
    }>;
    getSummary(accountId: string, baseCurrency?: string, property?: string): Promise<UtilitySummary>;
}
