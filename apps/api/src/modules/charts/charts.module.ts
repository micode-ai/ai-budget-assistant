import { Module } from '@nestjs/common';
import { ChartRenderService } from './chart-render.service';
import { ChartDataService } from './chart-data.service';
import { ChartsService } from './charts.service';
import { ChartDeliveryService } from './chart-delivery.service';
import { ChartSenderRegistry } from './chart-sender.registry';
import { BudgetsModule } from '../budgets/budgets.module';
import { InsightsModule } from '../insights/insights.module';
import { CurrencyExchangeModule } from '../currency-exchange/currency-exchange.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { ChartSubjectResolver } from './adhoc/chart-subject.resolver';
import { DebtsModule } from '../debts/debts.module';
import { SemanticFilterModule } from '../ai/semantic-filter/semantic-filter.module';
import { AdhocLoaderService } from './adhoc/adhoc-loader.service';
import { AdhocChartService } from './adhoc/adhoc-chart.service';
import { AdhocAlternativesService } from './adhoc/adhoc-alternatives.service';
import { ChartsController } from './charts.controller';

@Module({
  imports: [
    BudgetsModule,
    InsightsModule,
    CurrencyExchangeModule,
    SubscriptionsModule,
    DebtsModule,
    SemanticFilterModule,
  ],
  controllers: [ChartsController],
  providers: [
    ChartRenderService,
    ChartDataService,
    ChartsService,
    ChartSenderRegistry,
    ChartDeliveryService,
    ChartSubjectResolver,
    AdhocLoaderService,
    AdhocChartService,
    AdhocAlternativesService,
  ],
  exports: [
    ChartRenderService,
    ChartDataService,
    ChartsService,
    ChartSenderRegistry,
    ChartDeliveryService,
    AdhocChartService,
  ],
})
export class ChartsModule {}
