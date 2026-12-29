import { Module } from '@nestjs/common';
import { InvestmentsController } from './investments.controller';
import { InvestmentsService } from './investments.service';
import { InvestmentInsightsService } from './investment-insights.service';
import { TwelveDataService } from './twelve-data.service';
import { CurrencyExchangeModule } from '../currency-exchange/currency-exchange.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';

@Module({
  imports: [SubscriptionsModule, CurrencyExchangeModule],
  controllers: [InvestmentsController],
  providers: [InvestmentsService, InvestmentInsightsService, TwelveDataService],
  exports: [InvestmentsService, InvestmentInsightsService, TwelveDataService],
})
export class InvestmentsModule {}
