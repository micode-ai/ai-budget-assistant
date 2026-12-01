export interface PendingCategorySplit {
    categoryId: string | null;
    categoryName: string;
    amount: number;
    percentage: number;
    itemIndexes: number[];
}
export interface EditableItem {
    description: string;
    categoryId?: string | null;
    categoryName?: string | null;
    canonicalName?: string;
    quantity?: number;
    unitPrice?: number;
    totalPrice: number;
}
export type ItemEditCommand = {
    kind: 'setPrice';
    index: number;
    amount: number;
} | {
    kind: 'rename';
    index: number;
    description: string;
} | {
    kind: 'remove';
    index: number;
} | {
    kind: 'add';
    description: string;
    amount: number;
} | {
    kind: 'setTotal';
    amount: number;
};
export type ItemEditError = 'no_such_line' | 'invalid_amount' | 'empty_description';
export type ItemEditOutcome = {
    ok: true;
    items: EditableItem[];
    total: number;
} | {
    ok: false;
    error: ItemEditError;
};
export declare function parseItemEditCommand(text: string): ItemEditCommand | null;
export declare function applyItemEditCommand(items: EditableItem[], total: number, command: ItemEditCommand): ItemEditOutcome;
export declare function seedItemGroups(items: EditableItem[], splits: PendingCategorySplit[]): EditableItem[];
export declare function recomputeSplits(params: {
    items: EditableItem[];
    total: number;
    discount?: number | null;
    deposit?: number | null;
    existing: PendingCategorySplit[];
}): PendingCategorySplit[];
