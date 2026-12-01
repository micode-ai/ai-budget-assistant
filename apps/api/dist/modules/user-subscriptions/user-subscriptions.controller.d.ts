import { UserSubscriptionsService } from './user-subscriptions.service';
import { CreateUserSubscriptionDto, UpdateUserSubscriptionDto } from './dto';
import { AuthenticatedRequest } from '../../common/types';
export declare class UserSubscriptionsController {
    private readonly service;
    constructor(service: UserSubscriptionsService);
    findAll(req: AuthenticatedRequest): Promise<{
        id: string;
        accountId: string;
        name: string;
        amount: number;
        currencyCode: string;
        billingCycle: string;
        nextRenewalDate: string;
        categoryId: string | null;
        notes: string | null;
        detectedFrom: string | null;
        isActive: boolean;
        monthlyEquivalent: number;
        daysUntilRenewal: number;
        createdAt: string;
        updatedAt: string;
    }[]>;
    create(req: AuthenticatedRequest, dto: CreateUserSubscriptionDto): Promise<{
        id: string;
        accountId: string;
        name: string;
        amount: number;
        currencyCode: string;
        billingCycle: string;
        nextRenewalDate: string;
        categoryId: string | null;
        notes: string | null;
        detectedFrom: string | null;
        isActive: boolean;
        monthlyEquivalent: number;
        daysUntilRenewal: number;
        createdAt: string;
        updatedAt: string;
    }>;
    update(req: AuthenticatedRequest, id: string, dto: UpdateUserSubscriptionDto): Promise<{
        id: string;
        accountId: string;
        name: string;
        amount: number;
        currencyCode: string;
        billingCycle: string;
        nextRenewalDate: string;
        categoryId: string | null;
        notes: string | null;
        detectedFrom: string | null;
        isActive: boolean;
        monthlyEquivalent: number;
        daysUntilRenewal: number;
        createdAt: string;
        updatedAt: string;
    }>;
    remove(req: AuthenticatedRequest, id: string): Promise<{
        success: boolean;
    }>;
}
