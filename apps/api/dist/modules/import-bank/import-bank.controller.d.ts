import { ImportBankService } from './import-bank.service';
import { ImportBankAiPreviewService } from './ai-preview.service';
import { MappingService } from './mapping/mapping.service';
import { BankImportCommitBodyDto, CreateMappingBodyDto, RequestBankBodyDto } from './dto';
import type { AuthenticatedRequest } from '../../common/types';
import type { BankParserDescriptor } from '@budget/shared-types';
export declare class ImportBankController {
    private readonly service;
    private readonly mapping;
    private readonly aiPreview;
    constructor(service: ImportBankService, mapping: MappingService, aiPreview: ImportBankAiPreviewService);
    preview(req: AuthenticatedRequest, file: Express.Multer.File, body?: {
        mapping?: string;
        delimiter?: string;
        amountFormat?: 'polish' | 'standard';
        dateFormat?: 'auto' | 'DD.MM.YYYY' | 'DD-MM-YYYY' | 'YYYY-MM-DD';
    }, bankId?: BankParserDescriptor['id'], mappingId?: string, encoding?: 'auto' | 'utf-8' | 'windows-1250'): Promise<import("@budget/shared-types").BankImportPreviewResponse>;
    aiConsent(req: AuthenticatedRequest): Promise<{
        ok: boolean;
    }>;
    commit(req: AuthenticatedRequest, dto: BankImportCommitBodyDto): Promise<import("@budget/shared-types").BankImportCommitResponse>;
    listMappings(req: AuthenticatedRequest): import(".prisma/client").Prisma.PrismaPromise<{
        id: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        accountId: string;
        headerFingerprint: string;
        bankId: string | null;
        mapping: import("@prisma/client/runtime/library").JsonValue;
        delimiter: string;
        encoding: string;
        amountFormat: string;
        dateFormat: string;
    }[]>;
    createMapping(req: AuthenticatedRequest, dto: CreateMappingBodyDto): Promise<import("@budget/shared-types").CsvImportMapping>;
    deleteMapping(req: AuthenticatedRequest, id: string): Promise<void>;
    requestBank(req: AuthenticatedRequest, file: Express.Multer.File | undefined, dto: RequestBankBodyDto): Promise<{
        ok: boolean;
    }>;
}
