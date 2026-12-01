export interface PromoIdentity {
    chain: string;
    canonicalName: string;
    promoPrice: number | string | {
        toString(): string;
    };
    currencyCode: string;
    validFrom: Date | string;
    validTo: Date | string;
}
export declare function promoKey(p: PromoIdentity): string;
export declare function isPromoConfirmed(rows: {
    contributorKey: string;
    trusted: boolean;
    isAdmin: boolean;
}[], k: number, minTrusted: number): boolean;
