import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PriceHistoryService } from '../price-history/price-history.service';
import { CommunityPromoService } from './community-promo.service';
import { LeafletPushMatchService } from './leaflet-push-match.service';
import { LeafletNotificationLedger } from './leaflet-notification-ledger.service';
export declare class LeafletPromoPushCron {
    private readonly prisma;
    private readonly config;
    private readonly promos;
    private readonly priceHistory;
    private readonly matcher;
    private readonly ledger;
    private readonly notifications;
    private readonly logger;
    constructor(prisma: PrismaService, config: ConfigService, promos: CommunityPromoService, priceHistory: PriceHistoryService, matcher: LeafletPushMatchService, ledger: LeafletNotificationLedger, notifications: NotificationsService);
    handle(): Promise<void>;
    run(now: Date): Promise<void>;
    private processUser;
    cleanupOldLogs(): Promise<void>;
}
