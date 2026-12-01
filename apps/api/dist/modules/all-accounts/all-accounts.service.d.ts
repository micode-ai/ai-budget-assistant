import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
import type { AccountRole, AccountType, AllAccountsAnalyticsResponse } from '@budget/shared-types';
import type { LedgerRow } from './all-accounts.types';
export interface AccountMeta {
    id: string;
    name: string;
    type: AccountType;
    role: AccountRole;
    encrypted: boolean;
    shared: boolean;
    included: boolean;
}
export interface LedgerFilter {
    exclude: string[];
    onlyAccountIds: string[] | null;
}
export interface AnalyticsQuery {
    start: string;
    end: string;
    exclude: string[];
    onlyAccountIds: string[] | null;
    groupId: string | null;
}
export declare function allAccountsCacheKey(userId: string, currency: string, language: string, start: string, end: string, includedIds: string[], groupId?: string | null): string;
export declare class AllAccountsService {
    private readonly prisma;
    private readonly exchangeRateService;
    private readonly cache;
    constructor(prisma: PrismaService, exchangeRateService: ExchangeRateService, cache: CacheService);
    private resolve;
    loadLedger(userId: string, base: string, language: string, start: string, end: string, filter: LedgerFilter): Promise<{
        accounts: AccountMeta[];
        includedIds: string[];
        rows: LedgerRow[];
    }>;
    private loadRows;
    getAnalytics(user: {
        id: string;
        currencyCode: string;
    }, q: AnalyticsQuery): Promise<AllAccountsAnalyticsResponse>;
}
