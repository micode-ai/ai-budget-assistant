import { PrismaService } from '../../database/prisma.service';
import { NotificationDedupLedger } from '../../common/utils/notification-dedup-ledger';
export declare class LeafletNotificationLedger extends NotificationDedupLedger {
    private readonly prisma;
    constructor(prisma: PrismaService);
    recordWithId(accountId: string, type: string, dedupKey: string): Promise<string | null>;
    recordedKeys(accountId: string, dedupKeys: string[]): Promise<Set<string>>;
}
