export declare const PIN_AGREEMENT_RADIUS_M = 150;
export interface PinCandidate {
    contributorKey: string;
    lat: number;
    lng: number;
}
export declare function distanceMeters(aLat: number, aLng: number, bLat: number, bLng: number): number;
export declare function resolveStorePin(candidates: PinCandidate[], k: number, radiusM?: number): {
    lat: number;
    lng: number;
    agreeing: number;
} | null;
