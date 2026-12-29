import { Module } from '@nestjs/common';
import { UtilitiesController } from './utilities.controller';
import { UtilitiesService } from './utilities.service';
import { ServiceCostService } from './service-cost.service';
import { UtilityDocumentService } from './utility-document.service';
import { CurrencyExchangeModule } from '../currency-exchange/currency-exchange.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { ReceiptPdfService } from '../ai/services/receipt-pdf.service';

// ReceiptPdfService is stateless PDF IO, provided here instead of importing AiModule (as in LeafletsModule).
@Module({
  imports: [CurrencyExchangeModule, SubscriptionsModule],
  controllers: [UtilitiesController],
  providers: [UtilitiesService, UtilityDocumentService, ServiceCostService, ReceiptPdfService],
  exports: [UtilitiesService, UtilityDocumentService],
})
export class UtilitiesModule {}
