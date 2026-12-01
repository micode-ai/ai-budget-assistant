import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';
import { InboundReceiptProcessorService } from './inbound-receipt-processor.service';
import { STUCK_AFTER_MS } from './inbound-mail.config';
export { STUCK_AFTER_MS };
export declare const MAX_ATTEMPTS = 3;
export declare class InboundMailCron {
    private readonly prisma;
    private readonly config;
    private readonly processor;
    private readonly logger;
    constructor(prisma: PrismaService, config: ConfigService, processor: InboundReceiptProcessorService);
    requeueStuck(): Promise<void>;
    purgeExpired(): Promise<void>;
}
