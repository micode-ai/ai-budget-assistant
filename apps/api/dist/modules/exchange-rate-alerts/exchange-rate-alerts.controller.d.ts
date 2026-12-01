import { AuthenticatedRequest } from '../../common/types';
import { ExchangeRateAlertsService } from './exchange-rate-alerts.service';
import { CreateExchangeRateWatchDto } from './dto';
export declare class ExchangeRateAlertsController {
    private readonly service;
    constructor(service: ExchangeRateAlertsService);
    create(req: AuthenticatedRequest, dto: CreateExchangeRateWatchDto): Promise<{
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
    findAll(req: AuthenticatedRequest): Promise<({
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
    remove(req: AuthenticatedRequest, id: string): Promise<{
        success: boolean;
    }>;
}
