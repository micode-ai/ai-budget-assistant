import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { WrappedService } from './wrapped.service';
import { InsightNotificationLedger } from './insight-notification-ledger.service';
export declare function previousMonth(now: Date): {
    year: number;
    month: number;
};
export declare function periodEndedYesterday(now: Date, anchorDay: number | null): {
    year: number;
    month: number;
} | null;
export declare function monthlyWrappedDedupKey(userId: string, year: number, month: number): string;
export declare class MonthlyWrappedNotifyCron {
    private readonly prisma;
    private readonly notificationsService;
    private readonly wrappedService;
    private readonly ledger;
    private readonly logger;
    constructor(prisma: PrismaService, notificationsService: NotificationsService, wrappedService: WrappedService, ledger: InsightNotificationLedger);
    handleMonthlyWrapped(now?: Date): Promise<void>;
}
