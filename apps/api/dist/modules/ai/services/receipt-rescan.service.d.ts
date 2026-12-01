import { PrismaService } from '../../../database/prisma.service';
import { CacheService } from '../../../common/cache/cache.service';
import { CommunityPriceService } from '../../community-prices/community-price.service';
import { OcrService } from './ocr.service';
export interface ReceiptRescanFilter {
    emails?: string[];
    dryRun?: boolean;
}
export interface ReceiptRescanReport {
    startedAt: string;
    finishedAt: string | null;
    dryRun: boolean;
    candidates: number;
    outcomes: Record<string, number>;
    perUser: Record<string, Record<string, number>>;
}
export declare class ReceiptRescanService {
    private readonly prisma;
    private readonly cache;
    private readonly ocr;
    private readonly communityPrices;
    private readonly logger;
    constructor(prisma: PrismaService, cache: CacheService, ocr: OcrService, communityPrices: CommunityPriceService);
    lastReport(): Promise<ReceiptRescanReport | null>;
    start(filter: ReceiptRescanFilter): Promise<{
        started: boolean;
        alreadyRunning?: boolean;
        candidates: number;
    }>;
    private findCandidates;
    private run;
    private rescanOne;
    private doneKey;
    private markDone;
}
