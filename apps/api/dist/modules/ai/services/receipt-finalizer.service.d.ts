import { PrismaService } from '../../../database/prisma.service';
import { GeocodingService } from './geocoding.service';
import { MerchantRulesService } from '../../merchant-rules/merchant-rules.service';
import { PriceHistoryService } from '../../price-history/price-history.service';
import { ReceiptCategorySplitService } from './receipt-category-split.service';
import { CommunityPriceService } from '../../community-prices/community-price.service';
import type { CategoryWithName, ParsedReceipt, ReceiptExpense } from './ocr.service';
export interface ReceiptFinalizeOptions {
    communityBaseline?: boolean;
    attest?: boolean;
}
export declare class ReceiptFinalizerService {
    private readonly prisma;
    private readonly geocoding;
    private readonly priceHistory;
    private readonly categorySplitter;
    private readonly merchantRules;
    private readonly communityPrices?;
    private readonly logger;
    constructor(prisma: PrismaService, geocoding: GeocodingService, priceHistory: PriceHistoryService, categorySplitter: ReceiptCategorySplitService, merchantRules: MerchantRulesService, communityPrices?: CommunityPriceService | undefined);
    private buildReceiptExpense;
    private runPriceCheck;
    private resolveOwnerLanguage;
    private runCategorySplit;
    finalizeReceipt(parsed: ParsedReceipt & {
        suggestedCategory?: string;
    }, categories: CategoryWithName[], accountId: string, userId: string, options?: ReceiptFinalizeOptions): Promise<ReceiptExpense>;
    private issueScanAttestation;
    private composeAddressName;
}
