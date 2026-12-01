import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { ReceiptDuplicateService } from '../expenses/receipt-duplicate.service';
import { InboundMailAddressService } from './inbound-mail-address.service';
import { InboundReceiptProcessorService } from './inbound-receipt-processor.service';
import type { InboundReceiptDetail, InboundReceiptListItem } from '@budget/shared-types';
export declare class InboundReceiptService {
    private readonly prisma;
    private readonly cache;
    private readonly config;
    private readonly addresses;
    private readonly processor;
    private readonly duplicates;
    private readonly logger;
    constructor(prisma: PrismaService, cache: CacheService, config: ConfigService, addresses: InboundMailAddressService, processor: InboundReceiptProcessorService, duplicates: ReceiptDuplicateService);
    ingest(raw: unknown): Promise<{
        id: string;
    }>;
    private validateDocument;
    list(accountId: string, userId: string, status: 'pending' | 'handled'): Promise<InboundReceiptListItem[]>;
    countPending(accountId: string, userId: string): Promise<{
        pending: number;
    }>;
    detail(accountId: string, userId: string, id: string): Promise<InboundReceiptDetail>;
    document(accountId: string, userId: string, id: string): Promise<{
        mimeType: string;
        body: Buffer;
    }>;
    confirm(accountId: string, userId: string, id: string, expenseRef: string): Promise<void>;
    dismiss(accountId: string, userId: string, id: string): Promise<void>;
    retry(accountId: string, userId: string, id: string): Promise<InboundReceiptDetail>;
    private findOwned;
    private recomputeDuplicate;
    private listSelect;
    private toListItem;
}
