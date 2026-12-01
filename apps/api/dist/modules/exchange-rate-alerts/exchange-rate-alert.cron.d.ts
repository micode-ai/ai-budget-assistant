import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
export declare class ExchangeRateAlertCron {
    private readonly prisma;
    private readonly notificationsService;
    private readonly exchangeRateService;
    private readonly logger;
    constructor(prisma: PrismaService, notificationsService: NotificationsService, exchangeRateService: ExchangeRateService);
    checkWatches(): Promise<void>;
    cleanupOldHistory(): Promise<void>;
    private checkOne;
}
