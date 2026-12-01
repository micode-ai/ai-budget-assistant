import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from './notifications.service';
import { CacheService } from '../../common/cache/cache.service';
export declare class SharedActivityService {
    private readonly prisma;
    private readonly notifications;
    private readonly cache;
    private readonly logger;
    private readonly DEDUP_TTL_SEC;
    constructor(prisma: PrismaService, notifications: NotificationsService, cache: CacheService);
    notifyExpenseCreated(accountId: string, creatorUserId: string, expenseId: string, amount: number, currencyCode: string, description?: string): Promise<void>;
}
