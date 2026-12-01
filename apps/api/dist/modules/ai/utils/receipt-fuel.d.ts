export type ReceiptFuelType = 'petrol' | 'diesel' | 'lpg' | 'other';
export interface ReceiptFuel {
    litres: number;
    pricePerLitre: number;
    fuelType: ReceiptFuelType;
}
export declare const FUEL_TOLERANCE_PCT = 2;
export declare const FUEL_TOLERANCE_ABS = 0.05;
export declare const FUEL_MAX_LITRES = 300;
export declare const FUEL_MIN_LITRES = 1;
interface LineLike {
    totalPrice: number;
}
export declare function extractReceiptFuel(raw: unknown, items: LineLike[]): ReceiptFuel | null;
export {};
