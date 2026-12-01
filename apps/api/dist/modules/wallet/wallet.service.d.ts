import { PrismaService } from '../../database/prisma.service';
import { WalletCurrencyService } from './wallet-currency.service';
import { SetWalletBalanceDto, CreateWalletAdjustmentDto } from './dto';
export declare class WalletService {
    private readonly prisma;
    private readonly walletCurrency?;
    private readonly logger;
    constructor(prisma: PrismaService, walletCurrency?: WalletCurrencyService | undefined);
    isBalanceUnset(accountId: string): Promise<boolean>;
    setBalance(accountId: string, userId: string, dto: SetWalletBalanceDto): Promise<{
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
    findAll(accountId: string): Promise<{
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
    remove(accountId: string, currencyCode: string): Promise<{
        success: boolean;
    }>;
    getSummary(accountId: string, userId?: string): Promise<{
        balances: import("./wallet-balance.util").WalletBalanceRow[];
    }>;
    createAdjustment(accountId: string, userId: string, dto: CreateWalletAdjustmentDto): Promise<{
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
    listAdjustments(accountId: string): Promise<{
        id: string;
        accountId: string;
        currencyCode: string;
        delta: number;
        balanceBefore: number;
        balanceAfter: number;
        createdAt: string;
    }[]>;
    private untrackedThisMonth;
    private toAdjustmentResponse;
    private persistDerivedCurrencies;
    getSummariesForAccounts(userId: string): Promise<{
        accounts: {
            accountId: string;
            balances: import("./wallet-balance.util").WalletBalanceRow[];
        }[];
    }>;
    getBalanceHistory(accountId: string, days: number): Promise<{
        points: {
            date: string;
            balances: Record<string, number>;
        }[];
        currencies: string[];
    }>;
    getMonthlyBalanceHistory(accountId: string, months: number, timezone?: string | null): Promise<{
        months: {
            month: string;
            deltas: Record<string, number>;
            adjustments: Record<string, number>;
        }[];
        currencies: string[];
    }>;
}
