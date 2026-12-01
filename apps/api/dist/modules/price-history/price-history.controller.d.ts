import { AuthenticatedRequest } from '../../common/types';
import { PriceHistoryService } from './price-history.service';
import { UpsertAliasDto, MergeProductsDto, BasketCompareRequestDto } from './dto';
export declare class PriceHistoryController {
    private readonly priceHistoryService;
    constructor(priceHistoryService: PriceHistoryService);
    getPriceHistory(req: AuthenticatedRequest, period?: '3m' | '6m' | '12m' | 'all'): Promise<import("@budget/shared-types").PriceHistoryResponse>;
    listProducts(req: AuthenticatedRequest): Promise<import("@budget/shared-types").ProductListItem[]>;
    getProductDetail(req: AuthenticatedRequest, canonicalName: string): Promise<import("@budget/shared-types").PriceHistoryProduct>;
    upsertAlias(req: AuthenticatedRequest, dto: UpsertAliasDto): Promise<void>;
    deleteAlias(req: AuthenticatedRequest, rawName: string): Promise<void>;
    ignoreProduct(req: AuthenticatedRequest, rawName: string): Promise<void>;
    mergeProducts(req: AuthenticatedRequest, dto: MergeProductsDto): Promise<void>;
    deletePricePoint(req: AuthenticatedRequest, itemId: string): Promise<void>;
    backfillWithAi(req: AuthenticatedRequest): Promise<{
        updatedCount: number;
    }>;
    compareBasket(req: AuthenticatedRequest, dto: BasketCompareRequestDto): Promise<import("@budget/shared-types").BasketCompareResponse>;
}
