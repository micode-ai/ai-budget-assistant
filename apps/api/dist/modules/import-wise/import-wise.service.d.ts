import { GroupBudgetMirrorService } from '../groups/group-budget-mirror.service';
import { PrismaService } from '../../database/prisma.service';
import { ImportBatchesService } from '../import-batches/import-batches.service';
import { AnomalyService } from '../anomaly/anomaly.service';
import { MerchantRulesService } from '../merchant-rules/merchant-rules.service';
import { WiseImportCommitDto } from './dto';
import type { WiseImportPreviewResponse, WiseImportCommitResponse } from '@budget/shared-types';
export declare const MERCHANT_CATEGORY_HINTS: Record<string, string>;
export declare class ImportWiseService {
    private readonly prisma;
    private readonly importBatches;
    private readonly anomaly;
    private readonly merchantRules;
    private readonly groupMirror?;
    private readonly logger;
    constructor(prisma: PrismaService, importBatches: ImportBatchesService, anomaly: AnomalyService, merchantRules: MerchantRulesService, groupMirror?: GroupBudgetMirrorService | undefined);
    parsePreview(accountId: string, _userId: string, fileBuffer: Buffer): Promise<WiseImportPreviewResponse>;
    commit(accountId: string, userId: string, dto: WiseImportCommitDto): Promise<WiseImportCommitResponse>;
}
