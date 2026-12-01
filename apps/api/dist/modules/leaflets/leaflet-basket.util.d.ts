export interface BasketProduct {
    name: string;
    count: number;
}
export declare function buildUsualBasket(rows: {
    resolvedName: string;
    date: Date;
}[], listNames: string[], now: Date, cap?: number): BasketProduct[];
export declare function usualPrice(rows: {
    resolvedName: string;
    date: Date;
    unitPrice: number;
    currency: string;
}[], name: string, currency: string, now: Date): number | null;
export declare function resolveBasketIndex(index: unknown, basket: BasketProduct[], used: Set<number>): string | null;
