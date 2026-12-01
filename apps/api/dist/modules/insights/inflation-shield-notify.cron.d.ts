import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { InflationShieldService } from './inflation-shield.service';
import { InsightNotificationLedger } from './insight-notification-ledger.service';
export declare class InflationShieldNotifyCron {
    private readonly prisma;
    private readonly notificationsService;
    private readonly inflationShieldService;
    private readonly ledger;
    private readonly logger;
    constructor(prisma: PrismaService, notificationsService: NotificationsService, inflationShieldService: InflationShieldService, ledger: InsightNotificationLedger);
    handleInflationShieldNotifications(): Promise<void>;
    cleanupOldLogs(): Promise<void>;
}
