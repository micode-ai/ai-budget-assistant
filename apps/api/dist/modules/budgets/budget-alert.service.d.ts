import { MerchantCapsService } from '../merchant-caps/merchant-caps.service';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
export declare class BudgetAlertService {
    private readonly prisma;
    private readonly notifications;
    private readonly merchantCaps?;
    private readonly logger;
    constructor(prisma: PrismaService, notifications: NotificationsService, merchantCaps?: MerchantCapsService | undefined);
    checkBudgetsForAccount(accountId: string, expenseCurrencyCode: string): Promise<void>;
    private checkBudgetThresholds;
    private computeCategorySpend;
    private checkCategoryThresholds;
}
