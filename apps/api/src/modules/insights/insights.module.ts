import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { InsightsController } from './insights.controller';
import { InsightsService } from './insights.service';
import { AiInsightsService } from './ai-insights.service';
import { StoryService } from './story.service';
import { FatFinderService } from './fat-finder.service';
import { CashFlowForecastService } from './cash-flow-forecast.service';
import { BillsChecklistService } from './bills-checklist.service';
import { NeedsWantsService } from './needs-wants.service';
import { NetWorthService } from './net-worth.service';
import { NetWorthController } from './net-worth.controller';
import { SafeToSpendService } from './safe-to-spend.service';
import { ContextHintsService } from './context-hints.service';
import { WrappedService } from './wrapped.service';
import { InflationShieldService } from './inflation-shield.service';
import { InsightNotificationLedger } from './insight-notification-ledger.service';
import { InflationShieldNotifyCron } from './inflation-shield-notify.cron';
import { MonthlyWrappedNotifyCron } from './monthly-wrapped-notify.cron';
import { RealSalaryService } from './real-salary/real-salary.service';
import { RealSalaryBriefPdf } from './real-salary/real-salary-brief.pdf';
import { OfficialInflationService } from './real-salary/official-inflation.service';
import { CoicopClassifierService } from './real-salary/coicop-classifier.service';
import { EurostatClient } from './real-salary/eurostat.client';
import { BudgetsModule } from '../budgets/budgets.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { WalletModule } from '../wallet/wallet.module';
import { CurrencyExchangeModule } from '../currency-exchange/currency-exchange.module';
import { PriceHistoryModule } from '../price-history/price-history.module';
import { GamificationModule } from '../gamification/gamification.module';
import { InflationShieldTrackingModule } from './inflation-shield-tracking.module';

@Module({
  imports: [
    BudgetsModule,
    SubscriptionsModule,
    ConfigModule,
    WalletModule,
    CurrencyExchangeModule,
    PriceHistoryModule,
    GamificationModule,
    InflationShieldTrackingModule,
  ],
  controllers: [InsightsController, NetWorthController],
  providers: [
    InsightsService,
    AiInsightsService,
    StoryService,
    FatFinderService,
    SafeToSpendService,
    ContextHintsService,
    NetWorthService,
    CashFlowForecastService,
    BillsChecklistService,
    NeedsWantsService,
    WrappedService,
    InflationShieldService,
    InsightNotificationLedger,
    InflationShieldNotifyCron,
    MonthlyWrappedNotifyCron,
    RealSalaryService,
    RealSalaryBriefPdf,
    OfficialInflationService,
    CoicopClassifierService,
    EurostatClient,
  ],
  exports: [
    BillsChecklistService,
    InsightsService,
    AiInsightsService,
    StoryService,
    FatFinderService,
    SafeToSpendService,
    WrappedService,
    InflationShieldService,
    RealSalaryService,
    CoicopClassifierService,
  ],
})
export class InsightsModule {}
