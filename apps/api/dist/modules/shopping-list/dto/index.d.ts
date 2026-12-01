export declare class CreateListDto {
    clientId: string;
    name: string;
}
export declare class UpdateListDto {
    name?: string;
    isArchived?: boolean;
    sortOrder?: number;
}
export declare class CreateItemDto {
    clientId: string;
    canonicalName?: string | null;
    rawLabel: string;
    quantity?: number;
    unitPrice?: number | null;
    note?: string;
}
export declare class UpdateItemDto {
    isChecked?: boolean;
    quantity?: number;
    unitPrice?: number | null;
    rawLabel?: string;
    note?: string | null;
    sortOrder?: number;
}
export declare class CreateTemplateItemDto {
    canonicalName?: string | null;
    rawLabel: string;
}
export declare class CreateTemplateDto {
    name: string;
    items: CreateTemplateItemDto[];
}
export declare class UpdateTemplateDto {
    name: string;
}
export declare class PriceHintQueryDto {
    name: string;
}
export declare class ApplyTemplateDto {
    listId: string;
}
