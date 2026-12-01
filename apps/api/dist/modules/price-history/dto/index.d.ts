export declare class UpsertAliasDto {
    rawName: string;
    canonicalName: string;
}
export declare class MergeProductsDto {
    rawNames: string[];
    canonicalName: string;
}
declare class BasketItemDto {
    canonicalName: string;
    quantity: number;
}
export declare class BasketCompareRequestDto {
    items: BasketItemDto[];
    lat?: number;
    lng?: number;
}
export {};
