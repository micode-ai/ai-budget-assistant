import type { ImportRowKind, ColumnMapping } from '@budget/shared-types';
export declare class ImportRowDto {
    idx: number;
    kind: ImportRowKind;
    date: string;
    amount: number;
    currencyCode: string;
    description: string;
    merchant?: string;
    externalRef: string;
    suggestedCategoryName?: string;
    alreadyImported: boolean;
    possibleMerge?: boolean;
    mergeCandidateIds?: string[];
    fxFromCurrency?: string;
    fxFromAmount?: number;
    fxToCurrency?: string;
    fxToAmount?: number;
    fxRate?: number;
}
export declare class SaveMappingDto {
    name: string;
}
export declare class BankImportCommitBodyDto {
    rows: ImportRowDto[];
    saveMapping?: SaveMappingDto;
    bankId?: string;
    headerFingerprint?: string;
    mapping?: ColumnMapping;
    delimiter?: string;
    encoding?: string;
    amountFormat?: 'polish' | 'standard';
    dateFormat?: 'auto' | 'DD.MM.YYYY' | 'DD-MM-YYYY' | 'YYYY-MM-DD';
}
export declare class CreateMappingBodyDto {
    name: string;
    headerFingerprint: string;
    bankId?: string;
    mapping: ColumnMapping;
    delimiter?: string;
    encoding?: string;
    amountFormat?: 'polish' | 'standard';
    dateFormat?: 'auto' | 'DD.MM.YYYY' | 'DD-MM-YYYY' | 'YYYY-MM-DD';
}
export declare class RequestBankBodyDto {
    bankName: string;
    notes?: string;
}
