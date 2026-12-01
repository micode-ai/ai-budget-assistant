import { AuthenticatedRequest } from '../../common/types';
import { MerchantCapsService } from './merchant-caps.service';
import { UpsertMerchantCapDto } from './dto';
export declare class MerchantCapsController {
    private readonly service;
    constructor(service: MerchantCapsService);
    list(req: AuthenticatedRequest): Promise<{
        id: string;
        merchantNormalized: string;
        merchantLabel: string;
        amount: number;
        currencyCode: string;
        spent: number;
        percentUsed: number;
    }[]>;
    upsert(req: AuthenticatedRequest, dto: UpsertMerchantCapDto): Promise<{
        id: string;
        merchantNormalized: string;
        merchantLabel: string;
        amount: number;
        currencyCode: string;
        spent: number;
        percentUsed: number;
    }>;
    remove(req: AuthenticatedRequest, id: string): Promise<{
        success: true;
    }>;
}
