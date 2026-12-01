import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import { PrismaService } from '../../database/prisma.service';
import { TelegramService } from '../telegram/telegram.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AdminGateway } from '../admin/admin.gateway';
import { SubscriptionsService } from './subscriptions.service';
export declare class StripeBillingService {
    private readonly prisma;
    private readonly configService;
    private readonly subscriptions;
    private readonly telegramService;
    private readonly notificationsService;
    private readonly adminGateway?;
    private readonly stripe;
    private readonly logger;
    constructor(prisma: PrismaService, configService: ConfigService, subscriptions: SubscriptionsService, telegramService: TelegramService, notificationsService: NotificationsService, adminGateway?: (AdminGateway | null) | undefined);
    getOrCreateStripeCustomer(userId: string): Promise<string>;
    createCheckoutSession(userId: string, priceEnvKey: string, successUrl: string, cancelUrl: string, currencyCode: string | null | undefined): Promise<{
        sessionId: string;
        url: string | null;
    }>;
    createPortalSession(userId: string, returnUrl: string): Promise<{
        url: string;
    }>;
    handleWebhookEvent(event: Stripe.Event): Promise<void>;
    constructWebhookEvent(payload: Buffer, signature: string): Stripe.Event;
    private handleSubscriptionUpdated;
    private handleSubscriptionDeleted;
    private emitTierChange;
    private handleInvoicePaid;
    private handlePaymentFailed;
    private resolveTierFromPrice;
    private mapStripeStatus;
}
