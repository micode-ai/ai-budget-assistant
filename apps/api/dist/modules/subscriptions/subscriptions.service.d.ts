import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';
type SubscriptionRecord = NonNullable<Awaited<ReturnType<PrismaService['subscription']['findUnique']>>>;
export declare function stripePriceEnvKeys(code: string): string[];
export declare function formatPlanAmount(code: string, symbol: string, amountMinor: number): string;
export declare class SubscriptionsService {
    private readonly prisma;
    private readonly configService;
    private readonly logger;
    private readonly warnedUnprovisioned;
    constructor(prisma: PrismaService, configService: ConfigService);
    getOrCreateSubscription(userId: string): Promise<SubscriptionRecord>;
    getCurrent(userId: string): Promise<{
        id: string;
        tier: import(".prisma/client").$Enums.SubscriptionTier;
        status: import(".prisma/client").$Enums.SubscriptionStatus;
        currentPeriodStart: string | undefined;
        currentPeriodEnd: string | undefined;
        cancelAtPeriodEnd: boolean;
        trialStart: string | undefined;
        trialEnd: string | undefined;
    }>;
    resolvePlanCurrency(currencyCode: string | null | undefined): string;
    getPlans(currencyCode: string): {
        currency: string;
        symbol: string;
        plans: ({
            tier: "pro";
            name: string;
            monthly: {
                amount: number;
                display: string;
                priceEnvKey: string;
            };
            yearly: {
                amount: number;
                display: string;
                priceEnvKey: string;
            };
            monthlyEquivalent: string;
            features: string[];
        } | {
            tier: "business";
            name: string;
            monthly: {
                amount: number;
                display: string;
                priceEnvKey: string;
            };
            yearly: {
                amount: number;
                display: string;
                priceEnvKey: string;
            };
            monthlyEquivalent: string;
            features: string[];
        })[];
    };
    offeredPriceEnvKeys(currencyCode: string | null | undefined): Set<string>;
    resolvePriceId(priceEnvKey: string): string;
}
export {};
