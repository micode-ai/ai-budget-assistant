import { StatementAiService } from './ai/statement-ai.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { UsageTrackingService } from '../subscriptions/usage-tracking.service';
import { ImportBankAiPreviewService } from './ai-preview.service';
import { ImportBankDedupService } from './import-bank-dedup.service';
import type { BankImportPreviewResponse } from '@budget/shared-types';
export declare class ImportBankAiPdfService {
    private readonly statementAi;
    private readonly subscriptions;
    private readonly usage;
    private readonly aiPreview;
    private readonly dedup;
    private readonly logger;
    private static readonly MAX_PDF_PAGES;
    private static readonly AI_PDF_EXTRACTION_COST;
    private static readonly PAGE_JOINER;
    constructor(statementAi: StatementAiService, subscriptions: SubscriptionsService, usage: UsageTrackingService, aiPreview: ImportBankAiPreviewService, dedup: ImportBankDedupService);
    tryAiExtraction(accountId: string, userId: string, text: string, lines: string[], fileBuffer: Buffer): Promise<BankImportPreviewResponse>;
}
