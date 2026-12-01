import { PrismaService } from '../../database/prisma.service';
import type { BankParser } from './parsers/parser.interface';
import type { BankImportPreviewResponse } from '@budget/shared-types';
export declare class ImportBankDedupService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    buildPreviewResponse(accountId: string, parser: BankParser, parsedRows: ReturnType<BankParser['parse']>['rows'], parseErrors: number, fingerprint?: string): Promise<BankImportPreviewResponse>;
    private flagContentDuplicates;
    private flagPossibleMerges;
    dropDuplicateRows<T extends {
        externalRef?: string | null;
    }>(accountId: string, rows: T[]): Promise<T[]>;
}
