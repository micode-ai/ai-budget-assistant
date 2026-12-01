"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var StripeBillingService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.StripeBillingService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const stripe_1 = require("stripe");
const prisma_service_1 = require("../../database/prisma.service");
const telegram_service_1 = require("../telegram/telegram.service");
const notifications_service_1 = require("../notifications/notifications.service");
const ni18n = require("../notifications/notification-i18n");
const admin_gateway_1 = require("../admin/admin.gateway");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const pricingData = require("./pricing-data.json");
const subscriptions_service_1 = require("./subscriptions.service");
const PRICING = pricingData.currencies;
let StripeBillingService = StripeBillingService_1 = class StripeBillingService {
    constructor(prisma, configService, subscriptions, telegramService, notificationsService, adminGateway) {
        this.prisma = prisma;
        this.configService = configService;
        this.subscriptions = subscriptions;
        this.telegramService = telegramService;
        this.notificationsService = notificationsService;
        this.adminGateway = adminGateway;
        this.logger = new common_1.Logger(StripeBillingService_1.name);
        const stripeKey = this.configService.get('STRIPE_SECRET_KEY');
        if (stripeKey) {
            this.stripe = new stripe_1.default(stripeKey, { apiVersion: '2026-01-28.clover' });
        }
    }
    async getOrCreateStripeCustomer(userId) {
        const sub = await this.subscriptions.getOrCreateSubscription(userId);
        if (sub.stripeCustomerId) {
            return sub.stripeCustomerId;
        }
        const user = await this.prisma.user.findUniqueOrThrow({
            where: { id: userId },
        });
        const customer = await this.stripe.customers.create({
            email: user.email,
            name: user.name,
            metadata: { userId },
        });
        await this.prisma.subscription.update({
            where: { userId },
            data: { stripeCustomerId: customer.id },
        });
        return customer.id;
    }
    async createCheckoutSession(userId, priceEnvKey, successUrl, cancelUrl, currencyCode) {
        if (!this.subscriptions.offeredPriceEnvKeys(currencyCode).has(priceEnvKey)) {
            this.logger.warn(`Refused checkout with a price key not offered to user ${userId}`);
            throw new common_1.BadRequestException('This plan is not available for your currency');
        }
        const stripePriceId = this.subscriptions.resolvePriceId(priceEnvKey);
        const customerId = await this.getOrCreateStripeCustomer(userId);
        const sub = await this.prisma.subscription.findUnique({
            where: { userId },
        });
        if (sub?.stripeSubscriptionId && sub.status === 'active') {
            throw new common_1.BadRequestException('You already have an active subscription. Use the customer portal to manage it.');
        }
        const session = await this.stripe.checkout.sessions.create({
            customer: customerId,
            mode: 'subscription',
            payment_method_types: ['card'],
            line_items: [{ price: stripePriceId, quantity: 1 }],
            success_url: successUrl,
            cancel_url: cancelUrl,
            metadata: { userId },
            subscription_data: {
                metadata: { userId },
                trial_period_days: 7,
            },
            adaptive_pricing: { enabled: true },
        });
        return { sessionId: session.id, url: session.url };
    }
    async createPortalSession(userId, returnUrl) {
        const customerId = await this.getOrCreateStripeCustomer(userId);
        const session = await this.stripe.billingPortal.sessions.create({
            customer: customerId,
            return_url: returnUrl,
        });
        return { url: session.url };
    }
    async handleWebhookEvent(event) {
        this.logger.log(`Processing Stripe webhook: ${event.type}`);
        switch (event.type) {
            case 'checkout.session.completed': {
                const session = event.data.object;
                if (session.subscription && session.mode === 'subscription') {
                    const subscription = await this.stripe.subscriptions.retrieve(session.subscription);
                    await this.handleSubscriptionUpdated(subscription);
                }
                break;
            }
            case 'customer.subscription.created':
            case 'customer.subscription.updated':
                await this.handleSubscriptionUpdated(event.data.object);
                break;
            case 'customer.subscription.deleted':
                await this.handleSubscriptionDeleted(event.data.object);
                break;
            case 'invoice.paid':
                await this.handleInvoicePaid(event.data.object);
                break;
            case 'invoice.payment_succeeded':
                await this.handleInvoicePaid(event.data.object);
                break;
            case 'invoice.payment_failed':
                await this.handlePaymentFailed(event.data.object);
                break;
            default:
                this.logger.log(`Unhandled event type: ${event.type}`);
        }
    }
    constructWebhookEvent(payload, signature) {
        const webhookSecret = this.configService.get('STRIPE_WEBHOOK_SECRET');
        if (!webhookSecret) {
            throw new Error('STRIPE_WEBHOOK_SECRET is not configured — cannot verify webhook');
        }
        return this.stripe.webhooks.constructEvent(payload, signature, webhookSecret);
    }
    async handleSubscriptionUpdated(stripeSub) {
        const userId = stripeSub.metadata.userId;
        if (!userId) {
            this.logger.warn('Subscription webhook missing userId metadata');
            return;
        }
        const item = stripeSub.items.data[0];
        const priceId = item?.price.id;
        const tier = await this.resolveTierFromPrice(priceId);
        const periodStart = item?.current_period_start
            ? new Date(item.current_period_start * 1000)
            : null;
        const periodEnd = item?.current_period_end
            ? new Date(item.current_period_end * 1000)
            : null;
        const customerId = typeof stripeSub.customer === 'string'
            ? stripeSub.customer
            : stripeSub.customer.id;
        const existingSub = await this.prisma.subscription.findUnique({
            where: { userId },
            select: { tier: true, status: true },
        });
        const previousTier = existingSub?.tier;
        const previousStatus = existingSub?.status;
        const data = {
            tier,
            status: this.mapStripeStatus(stripeSub.status),
            stripeCustomerId: customerId,
            stripeSubscriptionId: stripeSub.id,
            stripePriceId: priceId,
            currentPeriodStart: periodStart,
            currentPeriodEnd: periodEnd,
            cancelAtPeriodEnd: stripeSub.cancel_at_period_end,
            trialStart: stripeSub.trial_start
                ? new Date(stripeSub.trial_start * 1000)
                : null,
            trialEnd: stripeSub.trial_end
                ? new Date(stripeSub.trial_end * 1000)
                : null,
        };
        await this.prisma.subscription.upsert({
            where: { userId },
            create: { userId, ...data },
            update: data,
        });
        const newStatus = this.mapStripeStatus(stripeSub.status);
        this.emitTierChange(userId, previousTier ?? 'free', tier);
        if (tier !== 'free' && previousTier !== tier) {
            try {
                const user = await this.prisma.user.findUnique({
                    where: { id: userId },
                    select: { name: true, email: true },
                });
                if (user) {
                    this.telegramService.notifyNewSubscription(user.name, user.email, tier);
                }
            }
            catch (error) {
                this.logger.warn(`Failed to send subscription notification: ${error}`);
            }
        }
        if (previousStatus === 'trialing' && newStatus === 'active') {
            const tierUpper = tier.toUpperCase();
            this.notificationsService.sendToUser(userId, (lang) => ni18n.subscriptionActivatedTitle(lang), (lang) => ni18n.subscriptionActivatedBody(lang, { tier: tierUpper }), { type: 'subscription_activated' }).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'StripeBillingService.sendToUser#activated'));
        }
    }
    async handleSubscriptionDeleted(stripeSub) {
        const userId = stripeSub.metadata.userId;
        if (!userId)
            return;
        const existing = await this.prisma.subscription.findUnique({
            where: { userId },
            select: { tier: true },
        });
        await this.prisma.subscription.update({
            where: { userId },
            data: {
                tier: 'free',
                status: 'canceled',
                stripeSubscriptionId: null,
                stripePriceId: null,
                canceledAt: new Date(),
                cancelAtPeriodEnd: false,
            },
        });
        this.emitTierChange(userId, existing?.tier ?? 'free', 'free');
    }
    emitTierChange(userId, fromTier, toTier) {
        if (fromTier === toTier)
            return;
        try {
            this.adminGateway?.emitSubscriptionChange({
                userId,
                fromTier,
                toTier,
                timestamp: new Date().toISOString(),
            });
        }
        catch (err) {
            this.logger.warn(`StripeBillingService.emitTierChange failed: ${err}`);
        }
    }
    async handleInvoicePaid(invoice) {
        if (invoice.amount_paid === 0)
            return;
        const customerId = typeof invoice.customer === 'string'
            ? invoice.customer
            : invoice.customer?.id;
        if (!customerId)
            return;
        const sub = await this.prisma.subscription.findUnique({
            where: { stripeCustomerId: customerId },
            select: { userId: true, tier: true },
        });
        if (!sub)
            return;
        const amountDisplay = (invoice.amount_paid / 100).toFixed(2);
        const currency = (invoice.currency || 'usd').toUpperCase();
        const tierUpper = sub.tier.toUpperCase();
        this.notificationsService.sendToUser(sub.userId, (lang) => ni18n.paymentSuccessTitle(lang), (lang) => ni18n.paymentSuccessBody(lang, { amount: amountDisplay, currency, tier: tierUpper }), { type: 'payment_success' }).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'StripeBillingService.sendToUser#paymentSuccess'));
    }
    async handlePaymentFailed(invoice) {
        const customerId = typeof invoice.customer === 'string'
            ? invoice.customer
            : invoice.customer?.id;
        if (!customerId)
            return;
        const sub = await this.prisma.subscription.findUnique({
            where: { stripeCustomerId: customerId },
        });
        if (sub) {
            await this.prisma.subscription.update({
                where: { id: sub.id },
                data: { status: 'past_due' },
            });
            this.notificationsService.sendToUser(sub.userId, (lang) => ni18n.paymentFailedTitle(lang), (lang) => ni18n.paymentFailedBody(lang), { type: 'payment_failed' }).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'StripeBillingService.sendToUser#paymentFailed'));
        }
    }
    async resolveTierFromPrice(priceId) {
        const currencies = ['', ...Object.keys(PRICING).map((code) => `_${code}`)];
        for (const suffix of currencies) {
            const proMonthly = this.configService.get(`STRIPE_PRO_MONTHLY_PRICE_ID${suffix}`);
            const proYearly = this.configService.get(`STRIPE_PRO_YEARLY_PRICE_ID${suffix}`);
            if (priceId === proMonthly || priceId === proYearly)
                return 'pro';
            const bizMonthly = this.configService.get(`STRIPE_BUSINESS_MONTHLY_PRICE_ID${suffix}`);
            const bizYearly = this.configService.get(`STRIPE_BUSINESS_YEARLY_PRICE_ID${suffix}`);
            if (priceId === bizMonthly || priceId === bizYearly)
                return 'business';
        }
        try {
            const price = await this.stripe.prices.retrieve(priceId);
            const tier = price.metadata?.tier;
            if (tier && ['pro', 'business'].includes(tier))
                return tier;
        }
        catch {
            this.logger.warn(`Could not resolve tier for price: ${priceId}`);
        }
        return 'free';
    }
    mapStripeStatus(stripeStatus) {
        const statusMap = {
            active: 'active',
            canceled: 'canceled',
            past_due: 'past_due',
            incomplete: 'incomplete',
            incomplete_expired: 'canceled',
            trialing: 'trialing',
            unpaid: 'past_due',
            paused: 'paused',
        };
        return statusMap[stripeStatus] || 'active';
    }
};
exports.StripeBillingService = StripeBillingService;
exports.StripeBillingService = StripeBillingService = StripeBillingService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(5, (0, common_1.Optional)()),
    __param(5, (0, common_1.Inject)((0, common_1.forwardRef)(() => admin_gateway_1.AdminGateway))),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        config_1.ConfigService,
        subscriptions_service_1.SubscriptionsService,
        telegram_service_1.TelegramService,
        notifications_service_1.NotificationsService, Object])
], StripeBillingService);
//# sourceMappingURL=stripe-billing.service.js.map