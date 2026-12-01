import { WalletService } from './wallet.service';
import { HistoricalRateService } from '../currency-exchange/historical-rate.service';
import { AuthenticatedRequest } from '../../common/types';
import { SetWalletBalanceDto, CreateWalletAdjustmentDto } from './dto';
export declare class WalletController {
    private readonly walletService;
    private readonly historicalRates?;
    constructor(walletService: WalletService, historicalRates?: HistoricalRateService | undefined);
    setBalance(req: AuthenticatedRequest, dto: SetWalletBalanceDto): Promise<{
        id: string;
        currencyCode: string;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        isDeleted: boolean;
        accountId: string;
        clientId: string;
        syncVersion: number;
        encryptedPayload: string | null;
        encryptionKeyVersion: number | null;
        initialAmount: import("@prisma/client/runtime/library").Decimal;
    }>;
    createAdjustment(req: AuthenticatedRequest, dto: CreateWalletAdjustmentDto): Promise<{
        adjustment: {
            id: string;
            accountId: string;
            currencyCode: string;
            delta: number;
            balanceBefore: number;
            balanceAfter: number;
            createdAt: string;
        } | null;
        untrackedThisMonth: number;
    }>;
    listAdjustments(req: AuthenticatedRequest): Promise<{
        id: string;
        accountId: string;
        currencyCode: string;
        delta: number;
        balanceBefore: number;
        balanceAfter: number;
        createdAt: string;
    }[]>;
    findAll(req: AuthenticatedRequest): Promise<{
        id: string;
        currencyCode: string;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        isDeleted: boolean;
        accountId: string;
        clientId: string;
        syncVersion: number;
        encryptedPayload: string | null;
        encryptionKeyVersion: number | null;
        initialAmount: import("@prisma/client/runtime/library").Decimal;
    }[]>;
    getSummary(req: AuthenticatedRequest): Promise<{
        balances: import("./wallet-balance.util").WalletBalanceRow[];
    }>;
    getAllSummaries(req: AuthenticatedRequest): Promise<{
        accounts: {
            accountId: string;
            balances: import("./wallet-balance.util").WalletBalanceRow[];
        }[];
    }>;
    getBalanceHistory(req: AuthenticatedRequest, days?: string): Promise<{
        points: {
            date: string;
            balances: Record<string, number>;
        }[];
        currencies: string[];
    }>;
    getMonthlyBalanceHistory(req: AuthenticatedRequest, months?: string): Promise<{
        monthEndRates: Record<string, import("../currency-exchange/historical-rate.service").EurRates>;
        months: {
            month: string;
            deltas: Record<string, number>;
            adjustments: Record<string, number>;
        }[];
        currencies: string[];
    }>;
    remove(req: AuthenticatedRequest, currencyCode: string): Promise<{
        success: boolean;
    }>;
}
