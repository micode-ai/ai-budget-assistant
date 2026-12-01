export declare class CreateWalletAdjustmentDto {
    currencyCode: string;
    actualBalance: number;
}
export declare class SetWalletBalanceDto {
    localId?: string;
    currencyCode: string;
    initialAmount: number;
}
