import { PrismaService } from '../../database/prisma.service';
import { CreateUserSubscriptionDto, UpdateUserSubscriptionDto } from './dto';
export declare class UserSubscriptionsService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    private computeMonthlyEquivalent;
    private computeDaysUntilRenewal;
    private mapSubscription;
    findAll(accountId: string): Promise<{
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
    private resolveCategory;
    create(accountId: string, dto: CreateUserSubscriptionDto): Promise<{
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
    update(accountId: string, id: string, dto: UpdateUserSubscriptionDto): Promise<{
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
    remove(accountId: string, id: string): Promise<{
        success: boolean;
    }>;
}
