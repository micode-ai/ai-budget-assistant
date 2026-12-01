import { PrismaService } from '../../database/prisma.service';
import { TwelveDataService } from './twelve-data.service';
import { CreatePortfolioHoldingDto, CreateInvestmentTransactionDto, UpdateInvestmentTransactionDto, PortfolioAnalyticsRequestDto } from './dto';
export declare class InvestmentsService {
    private readonly prisma;
    private readonly twelveData;
    private readonly logger;
    constructor(prisma: PrismaService, twelveData: TwelveDataService);
    searchAssets(query: string): Promise<import("./twelve-data.service").AssetSearchResult[]>;
    private resolveHoldingPk;
    getHoldings(accountId: string): Promise<({
        asset: {
            symbol: string;
            type: string;
            id: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
            logoUrl: string | null;
            exchange: string | null;
            currentPrice: import("@prisma/client/runtime/library").Decimal | null;
            priceCurrency: string;
            lastPriceUpdate: Date | null;
        };
    } & {
        id: string;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        isDeleted: boolean;
        accountId: string;
        clientId: string;
        notes: string | null;
        syncVersion: number;
        encryptedPayload: string | null;
        encryptionKeyVersion: number | null;
        assetId: string;
        quantity: import("@prisma/client/runtime/library").Decimal;
        averageCostBasis: import("@prisma/client/runtime/library").Decimal;
        totalInvested: import("@prisma/client/runtime/library").Decimal;
    })[]>;
    createHolding(accountId: string, userId: string, dto: CreatePortfolioHoldingDto): Promise<{
        asset: {
            symbol: string;
            type: string;
            id: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
            logoUrl: string | null;
            exchange: string | null;
            currentPrice: import("@prisma/client/runtime/library").Decimal | null;
            priceCurrency: string;
            lastPriceUpdate: Date | null;
        };
    } & {
        id: string;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        isDeleted: boolean;
        accountId: string;
        clientId: string;
        notes: string | null;
        syncVersion: number;
        encryptedPayload: string | null;
        encryptionKeyVersion: number | null;
        assetId: string;
        quantity: import("@prisma/client/runtime/library").Decimal;
        averageCostBasis: import("@prisma/client/runtime/library").Decimal;
        totalInvested: import("@prisma/client/runtime/library").Decimal;
    }>;
    removeHolding(accountId: string, holdingId: string): Promise<{
        success: boolean;
    }>;
    getTransactions(accountId: string, holdingId?: string): Promise<{
        type: string;
        id: string;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        isDeleted: boolean;
        accountId: string;
        date: Date;
        clientId: string;
        notes: string | null;
        syncVersion: number;
        encryptedPayload: string | null;
        encryptionKeyVersion: number | null;
        quantity: import("@prisma/client/runtime/library").Decimal;
        holdingId: string;
        pricePerUnit: import("@prisma/client/runtime/library").Decimal;
        totalAmount: import("@prisma/client/runtime/library").Decimal;
        fee: import("@prisma/client/runtime/library").Decimal;
    }[]>;
    createTransaction(accountId: string, userId: string, dto: CreateInvestmentTransactionDto): Promise<{
        type: string;
        id: string;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        isDeleted: boolean;
        accountId: string;
        date: Date;
        clientId: string;
        notes: string | null;
        syncVersion: number;
        encryptedPayload: string | null;
        encryptionKeyVersion: number | null;
        quantity: import("@prisma/client/runtime/library").Decimal;
        holdingId: string;
        pricePerUnit: import("@prisma/client/runtime/library").Decimal;
        totalAmount: import("@prisma/client/runtime/library").Decimal;
        fee: import("@prisma/client/runtime/library").Decimal;
    }>;
    updateTransaction(accountId: string, txId: string, dto: UpdateInvestmentTransactionDto): Promise<{
        type: string;
        id: string;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        isDeleted: boolean;
        accountId: string;
        date: Date;
        clientId: string;
        notes: string | null;
        syncVersion: number;
        encryptedPayload: string | null;
        encryptionKeyVersion: number | null;
        quantity: import("@prisma/client/runtime/library").Decimal;
        holdingId: string;
        pricePerUnit: import("@prisma/client/runtime/library").Decimal;
        totalAmount: import("@prisma/client/runtime/library").Decimal;
        fee: import("@prisma/client/runtime/library").Decimal;
    }>;
    removeTransaction(accountId: string, txId: string): Promise<{
        success: boolean;
    }>;
    getPortfolioSummary(accountId: string): Promise<{
        summary: {
            totalValue: number;
            totalInvested: number;
            totalPnL: number;
            totalPnLPercent: number;
            dayChange: number;
            dayChangePercent: number;
            holdings: {
                holdingId: string;
                assetId: string;
                symbol: string;
                name: string;
                assetType: "stock" | "crypto" | "etf" | "bond" | "commodity";
                quantity: number;
                averageCostBasis: number;
                currentPrice: number;
                marketValue: number;
                totalInvested: number;
                pnl: number;
                pnlPercent: number;
                dayChange: number;
                dayChangePercent: number;
                allocationPercent: number;
            }[];
        };
        lastPriceUpdate: string;
    }>;
    getPortfolioAnalytics(accountId: string, dto: PortfolioAnalyticsRequestDto): Promise<{
        performance: {
            dates: string[];
            values: number[];
            investedValues: number[];
            benchmarkValues: number[] | undefined;
            benchmarkName: string | undefined;
        };
        allocation: {
            assetType: "stock" | "crypto" | "etf" | "bond" | "commodity";
            value: number;
            percentage: number;
        }[];
        topGainers: {
            symbol: string;
            pnlPercent: number;
        }[];
        topLosers: {
            symbol: string;
            pnlPercent: number;
        }[];
    }>;
    refreshPrices(accountId: string): Promise<{
        success: boolean;
    }>;
    getAssetPriceHistory(accountId: string, holdingId: string, days?: number): Promise<{
        dates: string[];
        prices: number[];
    }>;
    private findOrCreateAsset;
    private recalculateHolding;
}
