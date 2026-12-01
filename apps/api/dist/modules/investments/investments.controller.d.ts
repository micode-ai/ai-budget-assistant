import { InvestmentsService } from './investments.service';
import { InvestmentInsightsService } from './investment-insights.service';
import { AuthenticatedRequest } from '../../common/types';
import { CreatePortfolioHoldingDto, CreateInvestmentTransactionDto, UpdateInvestmentTransactionDto, PortfolioAnalyticsRequestDto } from './dto';
export declare class InvestmentsController {
    private readonly investmentsService;
    private readonly investmentInsightsService;
    constructor(investmentsService: InvestmentsService, investmentInsightsService: InvestmentInsightsService);
    searchAssets(query: string): Promise<import("./twelve-data.service").AssetSearchResult[]>;
    getHoldings(req: AuthenticatedRequest): Promise<({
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
    createHolding(req: AuthenticatedRequest, dto: CreatePortfolioHoldingDto): Promise<{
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
    removeHolding(req: AuthenticatedRequest, id: string): Promise<{
        success: boolean;
    }>;
    getTransactions(req: AuthenticatedRequest, holdingId?: string): Promise<{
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
    createTransaction(req: AuthenticatedRequest, dto: CreateInvestmentTransactionDto): Promise<{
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
    updateTransaction(req: AuthenticatedRequest, id: string, dto: UpdateInvestmentTransactionDto): Promise<{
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
    removeTransaction(req: AuthenticatedRequest, id: string): Promise<{
        success: boolean;
    }>;
    getPortfolioSummary(req: AuthenticatedRequest): Promise<{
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
    getPortfolioAnalytics(req: AuthenticatedRequest, dto: PortfolioAnalyticsRequestDto): Promise<{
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
    getAssetPriceHistory(req: AuthenticatedRequest, id: string, days?: string): Promise<{
        dates: string[];
        prices: number[];
    }>;
    refreshPrices(req: AuthenticatedRequest): Promise<{
        success: boolean;
    }>;
    getInvestmentInsights(req: AuthenticatedRequest, language?: string): Promise<{
        insights: {
            id: any;
            insightType: any;
            title: any;
            description: any;
            severity: any;
            chartConfig: any;
            actionSuggestion: any;
            generatedAt: any;
        }[];
        generatedAt: string;
        portfolioSnapshotAt: string;
    }>;
}
