import { PrismaService } from '../../database/prisma.service';
import { BudgetsService } from '../budgets/budgets.service';
import { SafeToSpendService } from '../insights/safe-to-spend.service';
import { DebtsService } from '../debts/debts.service';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
import type { ChartData, ChartRefusal, ChartRequest } from './chart-types';
export interface ChartLoadInput {
    accountId: string;
    userId: string;
    currency: string;
    lang: string;
    timezone: string;
    encryptionTier: number;
    req: ChartRequest;
}
export type ChartLoadResult = {
    data: ChartData;
    fxApproximate: boolean;
} | {
    refusal: ChartRefusal;
};
export declare class ChartDataService {
    private readonly prisma;
    private readonly budgets;
    private readonly safeToSpend;
    private readonly exchangeRates;
    private readonly debts;
    private readonly logger;
    constructor(prisma: PrismaService, budgets: BudgetsService, safeToSpend: SafeToSpendService, exchangeRates: ExchangeRateService, debts: DebtsService);
    load(input: ChartLoadInput): Promise<ChartLoadResult>;
    private loadRange;
    private loadCategoryIndex;
    private categoryName;
    private shortDate;
    private midpoint;
    private periodTitle;
    private slotsOf;
    private spendingPeriod;
    private monthVsMonth;
    private byCategory;
    private loadIncomes;
    private incomeVsExpense;
    private topMerchants;
    private spendingCalendar;
    private categoryTrends;
    private upcomingCharges;
    private memberSplit;
    private goalsDebts;
    private budgetsChart;
    private safeToSpendChart;
}
