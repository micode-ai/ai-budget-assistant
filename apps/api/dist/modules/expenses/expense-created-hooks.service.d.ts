import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { AnomalyService } from '../anomaly/anomaly.service';
import { FamilyFeedService } from '../family-feed/family-feed.service';
import { CommunityPriceService } from '../community-prices/community-price.service';
import { InflationShieldTrackingService } from '../insights/inflation-shield-tracking.service';
import { ProductRulesService } from '../merchant-rules/product-rules.service';
import { WalletCurrencyService } from '../wallet/wallet-currency.service';
import { ExpenseCrossAccountService } from './expense-cross-account.service';
import { GroupBudgetMirrorService } from '../groups/group-budget-mirror.service';
export interface ExpenseCreatedHookExpense {
    id: string;
    amount: unknown;
    currencyCode: string;
    source: string | null;
}
export interface ExpenseCreatedHookOptions {
    mergeWithExpenseId?: string;
    scanAttestation?: string;
}
export interface LearnableExpenseItem {
    ruleKey: string;
    categoryId: string;
}
export declare class ExpenseCreatedHooksService {
    private readonly prisma;
    private readonly anomalyService;
    private readonly cacheService;
    private readonly familyFeed?;
    private readonly communityPrices?;
    private readonly shieldTracking?;
    private readonly productRules?;
    private readonly walletCurrency?;
    private readonly crossAccount?;
    private readonly groupMirror?;
    private readonly logger;
    constructor(prisma: PrismaService, anomalyService: AnomalyService, cacheService: CacheService, familyFeed?: FamilyFeedService | undefined, communityPrices?: CommunityPriceService | undefined, shieldTracking?: InflationShieldTrackingService | undefined, productRules?: ProductRulesService | undefined, walletCurrency?: WalletCurrencyService | undefined, crossAccount?: ExpenseCrossAccountService | undefined, groupMirror?: GroupBudgetMirrorService | undefined);
    private mergeBankCopy;
    private reconcileNotificationStub;
    onExpenseCreated(accountId: string, userId: string, expense: ExpenseCreatedHookExpense, learnableItems: LearnableExpenseItem[], options?: ExpenseCreatedHookOptions): Promise<void>;
}
