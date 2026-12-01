import { PrismaService } from '../../database/prisma.service';
import { CreateExchangeRateWatchDto } from './dto';
export declare const MAX_ACTIVE_WATCHES = 20;
export declare class ExchangeRateAlertsService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    create(userId: string, dto: CreateExchangeRateWatchDto): Promise<{
        id: string;
        createdAt: Date;
        isActive: boolean;
        userId: string;
        fromCurrency: string;
        toCurrency: string;
        triggeredAt: Date | null;
        targetRate: import("@prisma/client/runtime/library").Decimal;
        direction: import(".prisma/client").$Enums.RateWatchDirection;
        triggeredRate: import("@prisma/client/runtime/library").Decimal | null;
    } & {
        targetRate: number;
        triggeredRate: number | null;
    }>;
    findAllForUser(userId: string): Promise<({
        id: string;
        createdAt: Date;
        isActive: boolean;
        userId: string;
        fromCurrency: string;
        toCurrency: string;
        triggeredAt: Date | null;
        targetRate: import("@prisma/client/runtime/library").Decimal;
        direction: import(".prisma/client").$Enums.RateWatchDirection;
        triggeredRate: import("@prisma/client/runtime/library").Decimal | null;
    } & {
        targetRate: number;
        triggeredRate: number | null;
    })[]>;
    remove(userId: string, id: string): Promise<void>;
}
