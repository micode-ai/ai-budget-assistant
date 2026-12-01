import { PrismaService } from '../../../database/prisma.service';
import { CacheService } from '../../../common/cache/cache.service';
export interface GeocodeResult {
    lat: number;
    lng: number;
    displayName: string | null;
}
export interface GeocodeSearchResult {
    lat: number;
    lng: number;
    name: string;
}
export interface StructuredAddress {
    street?: string | null;
    city?: string | null;
    postalCode?: string | null;
    country?: string | null;
}
export declare function normalizeGeocodeQuery(address: string | null | undefined): string | null;
export declare function normalizeStreetForGeocode(s: string | null | undefined): string | null;
export declare class GeocodingService {
    private readonly prisma;
    private readonly cache?;
    private readonly logger;
    private lastRequestAt;
    private chain;
    constructor(prisma: PrismaService, cache?: CacheService | undefined);
    search(query: string, origin?: {
        lat: number;
        lng: number;
    }): Promise<GeocodeSearchResult[]>;
    geocode(address: string): Promise<GeocodeResult | null>;
    geocodeStructured(parts: StructuredAddress): Promise<GeocodeResult | null>;
    reverseGeocode(lat: number, lng: number): Promise<string | null>;
    private resolveStructured;
    private resolve;
    private throttled;
    private fetchNominatim;
    private fetchNominatimReverse;
    private fetchNominatimList;
}
