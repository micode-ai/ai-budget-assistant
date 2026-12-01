export type ShareType = 'equal' | 'exact' | 'percentage' | 'shares';
export interface RawShare {
    userId: string;
    value: number;
}
export interface ResolvedShare {
    userId: string;
    shareAmount: number;
}
export declare function resolveShares(totalAmount: number, splitType: ShareType, rawShares: RawShare[]): ResolvedShare[];
