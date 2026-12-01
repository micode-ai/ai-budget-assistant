export declare class RestoreItemDto {
    entityType: 'expense' | 'income';
    id: string;
}
export declare class RestoreDeletedDto {
    items: RestoreItemDto[];
}
