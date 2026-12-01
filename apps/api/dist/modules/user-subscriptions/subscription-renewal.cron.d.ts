import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
export type BillingCycle = 'monthly' | 'yearly' | 'quarterly' | 'weekly';
export declare function addCycle(date: Date, cycle: BillingCycle): Date;
export declare class SubscriptionRenewalCron {
    private readonly prisma;
    private readonly notificationsService;
    private readonly logger;
    constructor(prisma: PrismaService, notificationsService: NotificationsService);
    handleDueRenewals(): Promise<void>;
    handleRenewalReminders(): Promise<void>;
}
