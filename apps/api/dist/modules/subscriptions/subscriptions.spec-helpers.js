"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.makeServices = makeServices;
const subscriptions_service_1 = require("./subscriptions.service");
const usage_tracking_service_1 = require("./usage-tracking.service");
const stripe_billing_service_1 = require("./stripe-billing.service");
function makeServices(prismaOverrides = {}, adminGateway) {
    const baseSub = {
        id: 'sub-1',
        userId: 'u1',
        tier: 'free',
        status: 'active',
        aiRequestsUsed: 0,
        aiRequestsResetAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        customAiLimit: null,
        bonusAiRequests: 0,
        stripeCustomerId: null,
        stripeSubscriptionId: null,
        cancelAtPeriodEnd: false,
        currentPeriodStart: null,
        currentPeriodEnd: null,
        trialStart: null,
        trialEnd: null,
    };
    const prisma = {
        subscription: {
            upsert: jest.fn().mockResolvedValue(baseSub),
            findUnique: jest.fn().mockResolvedValue(baseSub),
            findUniqueOrThrow: jest.fn().mockResolvedValue(baseSub),
            update: jest.fn().mockResolvedValue(baseSub),
        },
        accountMember: {
            count: jest.fn().mockResolvedValue(0),
        },
        usageLog: {
            create: jest.fn().mockResolvedValue({}),
            findMany: jest.fn().mockResolvedValue([]),
        },
        user: {
            findUnique: jest.fn().mockResolvedValue(null),
        },
        $transaction: jest.fn(async (cmds) => {
            if (Array.isArray(cmds))
                return Promise.all(cmds);
            return cmds();
        }),
        ...prismaOverrides,
    };
    const configService = {
        get: jest.fn().mockReturnValue(undefined),
    };
    const telegramService = { notifyNewSubscription: jest.fn() };
    const notificationsService = { sendToUser: jest.fn().mockReturnValue(Promise.resolve()) };
    const subscriptions = new subscriptions_service_1.SubscriptionsService(prisma, configService);
    const usage = new usage_tracking_service_1.UsageTrackingService(prisma, subscriptions);
    const billing = new stripe_billing_service_1.StripeBillingService(prisma, configService, subscriptions, telegramService, notificationsService, adminGateway);
    return { subscriptions, usage, billing, prisma, configService, telegramService, notificationsService };
}
//# sourceMappingURL=subscriptions.spec-helpers.js.map