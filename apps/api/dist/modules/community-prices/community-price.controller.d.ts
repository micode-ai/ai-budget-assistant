import { CommunityPriceService } from './community-price.service';
export declare class CommunityPriceController {
    private readonly service;
    constructor(service: CommunityPriceService);
    getPrices(product?: string, region?: string, period?: string): Promise<import("@budget/shared-types").CommunityPriceResponse>;
    search(q?: string): Promise<import("@budget/shared-types").CommunityProductSearchItem[]>;
    map(product?: string, region?: string, period?: string): Promise<import("@budget/shared-types").CommunityPriceMapPoint[]>;
}
