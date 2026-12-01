import { Response } from 'express';
import { AuthenticatedRequest } from '../../common/types';
import { SubscriptionsService } from './subscriptions.service';
import { StripeBillingService } from './stripe-billing.service';
import { UsageTrackingService } from './usage-tracking.service';
import { CreateCheckoutSessionDto, CreatePortalSessionDto } from './dto';
export declare class SubscriptionsController {
    private readonly subscriptionsService;
    private readonly billing;
    private readonly usage;
    constructor(subscriptionsService: SubscriptionsService, billing: StripeBillingService, usage: UsageTrackingService);
    handleRedirect(target: string, res: Response): void;
    getPlans(req: AuthenticatedRequest): Promise<{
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
    }>;
    getCurrent(req: AuthenticatedRequest): Promise<{
        id: string;
        tier: import(".prisma/client").$Enums.SubscriptionTier;
        status: import(".prisma/client").$Enums.SubscriptionStatus;
        currentPeriodStart: string | undefined;
        currentPeriodEnd: string | undefined;
        cancelAtPeriodEnd: boolean;
        trialStart: string | undefined;
        trialEnd: string | undefined;
    }>;
    getUsage(req: AuthenticatedRequest): Promise<{
        tier: import(".prisma/client").$Enums.SubscriptionTier;
        aiRequestsUsed: number;
        aiRequestsLimit: number;
        resetAt: string | undefined;
        percentUsed: number;
        isTrialing: boolean;
        bonusAiRequests: number;
    }>;
    getUsageDetails(req: AuthenticatedRequest, month?: string, year?: string): Promise<{
        month: number;
        year: number;
        totalCost: number;
        totalRequests: number;
        summary: {
            feature: string;
            count: number;
            totalCost: number;
        }[];
        logs: {
            id: string;
            feature: string;
            cost: number;
            date: string;
        }[];
    }>;
    createCheckout(req: AuthenticatedRequest, dto: CreateCheckoutSessionDto): Promise<{
        sessionId: string;
        url: string | null;
    }>;
    createPortal(req: AuthenticatedRequest, dto: CreatePortalSessionDto): Promise<{
        url: string;
    }>;
}
