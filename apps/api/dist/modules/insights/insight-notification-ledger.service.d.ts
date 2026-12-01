import { PrismaService } from '../../database/prisma.service';
import { NotificationDedupLedger } from '../../common/utils/notification-dedup-ledger';
export declare class InsightNotificationLedger extends NotificationDedupLedger {
    constructor(prisma: PrismaService);
}
