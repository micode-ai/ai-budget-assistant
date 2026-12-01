import { GroupBudgetMirrorService } from '../groups/group-budget-mirror.service';
import { PrismaService } from '../../database/prisma.service';
import { ImportBatchesService } from '../import-batches/import-batches.service';
import { MappingService } from './mapping/mapping.service';
import { TelegramService } from '../telegram/telegram.service';
import { AnomalyService } from '../anomaly/anomaly.service';
import { MerchantRulesService } from '../merchant-rules/merchant-rules.service';
import { type EncodingHint } from './utils/encoding';
import { SignatureService } from './ai/signature.service';
import { ImportBankAiPreviewService } from './ai-preview.service';
import { ImportBankAiPdfService } from './ai-pdf.service';
import { ImportBankDedupService } from './import-bank-dedup.service';
import type { BankParser } from './parsers/parser.interface';
import type { BankImportPreviewResponse, BankImportCommitResponse } from '@budget/shared-types';
import type { BankImportCommitBodyDto, RequestBankBodyDto } from './dto';
export interface PreviewOptions {
    bankId?: BankParser['id'];
    mappingId?: string;
    encoding?: EncodingHint;
    inlineMapping?: import('@budget/shared-types').ColumnMapping;
    delimiter?: string;
    amountFormat?: 'polish' | 'standard';
    dateFormat?: 'auto' | 'DD.MM.YYYY' | 'DD-MM-YYYY' | 'YYYY-MM-DD';
}
export declare class ImportBankService {
    private readonly prisma;
    private readonly importBatches;
    private readonly mapping;
    private readonly telegram;
    private readonly anomaly;
    private readonly merchantRules;
    private readonly signatures;
    private readonly aiPreview;
    private readonly aiPdf;
    private readonly dedup;
    private readonly groupMirror?;
    private readonly logger;
    constructor(prisma: PrismaService, importBatches: ImportBatchesService, mapping: MappingService, telegram: TelegramService, anomaly: AnomalyService, merchantRules: MerchantRulesService, signatures: SignatureService, aiPreview: ImportBankAiPreviewService, aiPdf: ImportBankAiPdfService, dedup: ImportBankDedupService, groupMirror?: GroupBudgetMirrorService | undefined);
    requestBank(user: {
        name: string;
        email: string;
    }, dto: RequestBankBodyDto, file?: Express.Multer.File): Promise<{
        ok: boolean;
    }>;
    parsePreview(accountId: string, userId: string, fileBuffer: Buffer, opts: PreviewOptions): Promise<BankImportPreviewResponse>;
    private parsePdfPreview;
    commit(accountId: string, userId: string, dto: BankImportCommitBodyDto): Promise<BankImportCommitResponse>;
}
