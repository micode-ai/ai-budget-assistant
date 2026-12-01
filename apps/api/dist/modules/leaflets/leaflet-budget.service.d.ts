import type { LeafletBudget } from '@budget/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { UsageTrackingService } from '../subscriptions/usage-tracking.service';
type Tier = 'free' | 'pro' | 'business';
export declare const LEAFLET_PAGE_LIMITS: Record<Tier, number>;
export declare class LeafletBudgetService {
    private readonly prisma;
    private readonly subscriptions;
    private readonly usage;
    constructor(prisma: PrismaService, subscriptions: SubscriptionsService, usage: UsageTrackingService);
    private limitFor;
    private fresh;
    consume(userId: string, accountId: string | null, pages?: number): Promise<void>;
    refund(userId: string, pages?: number): Promise<void>;
    get(userId: string): Promise<LeafletBudget>;
}
export {};
