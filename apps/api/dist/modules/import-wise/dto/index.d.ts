import type { WiseImportRowKind } from '@budget/shared-types';
export declare class WiseImportRowDto {
    idx: number;
    kind: WiseImportRowKind;
    date: string;
    amount: number;
    currencyCode: string;
    description: string;
    merchant?: string;
    externalRef: string;
    suggestedCategoryName?: string;
    alreadyImported: boolean;
    fxFromCurrency?: string;
    fxFromAmount?: number;
    fxToCurrency?: string;
    fxToAmount?: number;
    fxRate?: number;
}
export declare class WiseImportCommitDto {
    rows: WiseImportRowDto[];
}
