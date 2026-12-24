import { Module } from '@nestjs/common';
import { UserSubscriptionsController } from './user-subscriptions.controller';
import { UserSubscriptionsService } from './user-subscriptions.service';
import { SubscriptionRenewalCron } from './subscription-renewal.cron';
import { PolicyRecordsController } from './policy-records.controller';
import { PolicyRecordsService } from './policy-records.service';
import { PolicyRenewalCron } from './policy-renewal.cron';
import { CurrencyExchangeModule } from '../currency-exchange/currency-exchange.module';

@Module({
  imports: [CurrencyExchangeModule],
  controllers: [UserSubscriptionsController, PolicyRecordsController],
  providers: [UserSubscriptionsService, PolicyRecordsService, SubscriptionRenewalCron, PolicyRenewalCron],
  exports: [UserSubscriptionsService],
})
export class UserSubscriptionsModule {}
