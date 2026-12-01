import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { SignatureService } from './ai/signature.service';
import { StatementAiService } from './ai/statement-ai.service';
import { ImportBankDedupService } from './import-bank-dedup.service';
import type { BankImportPreviewResponse } from '@budget/shared-types';
export declare class ImportBankAiPreviewService {
    private readonly prisma;
    private readonly cache;
    private readonly signatures;
    private readonly statementAi;
    private readonly dedup;
    private static readonly MAX_INFERENCES_PER_DAY;
    constructor(prisma: PrismaService, cache: CacheService, signatures: SignatureService, statementAi: StatementAiService, dedup: ImportBankDedupService);
    tryAiMapping(accountId: string, userId: string, text: string, headers: string[], fingerprint: string, delimiter: string): Promise<BankImportPreviewResponse>;
    private getConsentAccount;
    resolveAiConsent(accountId: string): Promise<'ok' | 'needs_consent' | 'unsupported'>;
    grantAiConsent(accountId: string): Promise<{
        ok: boolean;
    }>;
    private consumeInferenceQuota;
    private resolveDefaultCurrency;
    isMappingCorrection(headerFingerprint: string, mapping: import('@budget/shared-types').ColumnMapping | undefined): Promise<boolean>;
}
export declare function parseInferenceQuotaEnv(raw: string | undefined, fallback?: number): number;
