import type { BasketCompareItem, BasketCompareResponse } from '@budget/shared-types';
export interface BasketRow {
    resolvedName: string;
    date: Date;
    unitPrice: number;
    merchant: string;
    currency: string;
}
export declare function computeBasket(rows: BasketRow[], basket: BasketCompareItem[], now?: Date, storeCoords?: Map<string, {
    lat: number;
    lng: number;
}>, origin?: {
    lat: number;
    lng: number;
}, nearbyRadiusKm?: number): BasketCompareResponse;
