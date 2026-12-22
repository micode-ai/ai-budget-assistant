import { Module } from '@nestjs/common';
import { UserSubscriptionsController } from './user-subscriptions.controller';
import { UserSubscriptionsService } from './user-subscriptions.service';
import { SubscriptionRenewalCron } from './subscription-renewal.cron';
import { PolicyRenewalCron } from './policy-renewal.cron';
import { CurrencyExchangeModule } from '../currency-exchange/currency-exchange.module';

@Module({
  imports: [CurrencyExchangeModule],
  controllers: [UserSubscriptionsController],
  providers: [UserSubscriptionsService, SubscriptionRenewalCron, PolicyRenewalCron],
  exports: [UserSubscriptionsService],
})
export class UserSubscriptionsModule {}
