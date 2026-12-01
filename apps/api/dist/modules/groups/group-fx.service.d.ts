import { PrismaService } from '../../database/prisma.service';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
import { type ConversionResult } from './group-fx';
import { GroupExpenseShareInputDto, UpdateGroupExpenseDto } from './dto';
import type { GroupFxPreview } from '@budget/shared-types';
export declare const FX_MANUAL_RATE_FACTOR = 3;
export declare const MAX_SHARES = 20;
export interface StoredFxFigures {
    amount: unknown;
    originalAmount: unknown;
    originalCurrency: string | null;
    fxRate: unknown;
}
export declare class GroupFxService {
    private readonly prisma;
    private readonly rates;
    constructor(prisma: PrismaService, rates: ExchangeRateService);
    resolveShares(amount: number, splitType: string, shares: GroupExpenseShareInputDto[]): import("./group-ledger").ResolvedGroupShare[];
    groupCurrencyOf(groupId: string): Promise<string>;
    private fxUnavailable;
    assertEntryCurrency(code: string, groupCurrency: string): void;
    private providerRate;
    convertEntry(entryAmount: number, currency: string, groupCurrency: string, manualRate?: number): Promise<Extract<ConversionResult, {
        ok: true;
    }>>;
    checked(r: ConversionResult): Extract<ConversionResult, {
        ok: true;
    }>;
    resolveFxShares(amount: number, originalAmount: number | null, splitType: string, shares: GroupExpenseShareInputDto[]): import("./group-ledger").ResolvedGroupShare[];
    fxPreview(groupId: string, currency: string): Promise<GroupFxPreview>;
    resolveEditFigures(groupId: string, expense: StoredFxFigures, dto: UpdateGroupExpenseDto): Promise<{
        amount: number;
        originalAmount: number | null;
        fxData: Record<string, unknown>;
    }>;
}
