import { PrismaService } from '../database/prisma.service';
import { CacheService } from './cache/cache.service';
import { VehiclesService } from '../modules/vehicles/vehicles.service';
import type { ReceiptFuel } from '../modules/ai/utils/receipt-fuel';
export type BotFuelPrefix = 'telegram' | 'wa' | 'slack';
export declare const FUEL_OFFER_TTL_SEC = 1800;
export declare const AWAITING_FUEL_ODOMETER_TTL_SEC = 600;
export declare const MAX_ODOMETER_KM = 9999999;
export declare const fuelOfferKey: (prefix: BotFuelPrefix, offerId: string) => string;
export declare const awaitingFuelOdometerKey: (prefix: BotFuelPrefix, userKey: string) => string;
export interface FuelVehicleLike {
    id: string;
    name: string;
    fuelType: string;
}
export declare function pickFuelVehicle<V extends FuelVehicleLike>(vehicles: V[], lastUsedVehicleId: string | null, fuel: Pick<ReceiptFuel, 'fuelType'>): V | null;
export declare function parseOdometer(text: string): number | null;
export interface FuelOffer {
    userId: string;
    accountId: string;
    expenseId: string;
    vehicleId: string;
    vehicleName: string;
    litres: number;
    pricePerLitre: number;
    fuelType: ReceiptFuel['fuelType'];
    currencyCode: string;
}
type Translate = (key: string, lang: string | undefined, params?: Record<string, string>) => string;
export declare function fuelOfferParams(offer: FuelOffer, escape?: (s: string) => string): Record<string, string>;
export declare function buildFuelOfferText(offer: FuelOffer, translate: Translate, lang: string | undefined, escape?: (s: string) => string): string;
export declare function buildFuelOfferButton(offer: FuelOffer, translate: Translate, lang: string | undefined, short?: boolean): string;
export declare function buildFuelSavedText(offer: FuelOffer, odometerKm: number, translate: Translate, lang: string | undefined, escape?: (s: string) => string): string;
export type ArmFuelResult = {
    status: 'armed';
    offer: FuelOffer;
} | {
    status: 'expired';
} | {
    status: 'not_owner';
} | {
    status: 'viewer';
};
export type FuelOdometerResult = {
    status: 'idle';
} | {
    status: 'invalid';
} | {
    status: 'viewer';
} | {
    status: 'failed';
} | {
    status: 'saved';
    offer: FuelOffer;
    odometerKm: number;
};
export declare class BotReceiptFuelService {
    private readonly vehicles;
    private readonly prisma;
    private readonly cache;
    private readonly logger;
    constructor(vehicles: VehiclesService, prisma: PrismaService, cache: CacheService);
    createOffer(prefix: BotFuelPrefix, params: {
        userId: string;
        accountId: string;
        expenseId: string;
        fuel: ReceiptFuel | null | undefined;
        currencyCode: string;
    }): Promise<{
        offerId: string;
        offer: FuelOffer;
    } | null>;
    arm(prefix: BotFuelPrefix, userKey: string, offerId: string, userId: string, otherModeKeys: string[]): Promise<ArmFuelResult>;
    skip(prefix: BotFuelPrefix, userKey: string, offerId: string, userId: string): Promise<boolean>;
    consumeOdometer(prefix: BotFuelPrefix, userKey: string, text: string): Promise<FuelOdometerResult>;
    private canWrite;
}
export {};
