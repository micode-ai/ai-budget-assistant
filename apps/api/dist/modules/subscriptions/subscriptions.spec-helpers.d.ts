import { SubscriptionsService } from './subscriptions.service';
import { UsageTrackingService } from './usage-tracking.service';
import { StripeBillingService } from './stripe-billing.service';
export declare function makeServices(prismaOverrides?: Record<string, any>, adminGateway?: any): {
    subscriptions: SubscriptionsService;
    usage: UsageTrackingService;
    billing: StripeBillingService;
    prisma: any;
    configService: any;
    telegramService: any;
    notificationsService: any;
};
