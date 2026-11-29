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

@Module({
  imports: [BudgetsModule, InsightsModule, CurrencyExchangeModule, SubscriptionsModule],
  providers: [
    ChartRenderService,
    ChartDataService,
    ChartsService,
    ChartSenderRegistry,
    ChartDeliveryService,
  ],
  exports: [
    ChartRenderService,
    ChartDataService,
    ChartsService,
    ChartSenderRegistry,
    ChartDeliveryService,
  ],
})
export class ChartsModule {}
