import { PrismaService } from '../../../database/prisma.service';
import type { ColumnMapping } from '@budget/shared-types';
export interface StoredSignature {
    mapping: ColumnMapping;
    delimiter?: string;
    amountFormat?: 'polish' | 'standard';
    dateFormat?: 'auto' | 'DD.MM.YYYY' | 'DD-MM-YYYY' | 'YYYY-MM-DD';
    bankLabel?: string;
}
export declare function isQuarantined(row: {
    confirmedCount: number;
    correctedCount: number;
}): boolean;
export declare class SignatureService {
    private readonly prisma;
    private readonly logger;
    constructor(prisma: PrismaService);
    find(headerFingerprint: string): Promise<StoredSignature | null>;
    record(input: {
        headerFingerprint: string;
        mapping: ColumnMapping;
        delimiter?: string;
        amountFormat?: string;
        dateFormat?: string;
        bankLabel?: string;
    }): Promise<void>;
    confirm(headerFingerprint: string): Promise<void>;
    markCorrected(headerFingerprint: string): Promise<void>;
    private bump;
}
