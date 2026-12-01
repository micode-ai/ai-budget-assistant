import { PrismaService } from '../../../database/prisma.service';
import type { CreateCsvImportMappingDto, CsvImportMapping } from '@budget/shared-types';
export declare class MappingService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    list(accountId: string): import(".prisma/client").Prisma.PrismaPromise<{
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
    findByFingerprint(accountId: string, headerFingerprint: string): import(".prisma/client").Prisma.Prisma__CsvImportMappingClient<{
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
    } | null, null, import("@prisma/client/runtime/library").DefaultArgs>;
    create(accountId: string, dto: CreateCsvImportMappingDto): Promise<CsvImportMapping>;
    delete(accountId: string, id: string): Promise<void>;
    rekey(id: string, headerFingerprint: string): Promise<void>;
}
