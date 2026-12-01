import { PrismaService } from '../../database/prisma.service';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
import type { SettleUpResponse, SettleUpPayResponse } from '@budget/shared-types';
import type { SettleUpPayDto } from './dto';
export declare class TripSettleUpService {
    private readonly prisma;
    private readonly exchangeRateService;
    constructor(prisma: PrismaService, exchangeRateService: ExchangeRateService);
    getBalances(accountId: string): Promise<SettleUpResponse>;
    createPayment(accountId: string, dto: SettleUpPayDto, callerUserId: string): Promise<SettleUpPayResponse>;
    confirmPayment(accountId: string, transactionId: string, callerUserId: string): Promise<{
        id: string;
        createdAt: Date;
        amount: import("@prisma/client/runtime/library").Decimal;
        method: import(".prisma/client").$Enums.SettleMethod | null;
        status: import(".prisma/client").$Enums.SettleStatus;
        accountId: string;
        fromUserId: string;
        toUserId: string;
        confirmedAt: Date | null;
    }>;
}
