import { PrismaService } from '../../database/prisma.service';
export declare const RECEIPT_SEEN_RETENTION_WEEKS = 12;
export declare class CommunityReceiptSeenPruneCron {
    private readonly prisma;
    private readonly logger;
    constructor(prisma: PrismaService);
    prune(now?: Date): Promise<number>;
}
