import { Module } from '@nestjs/common';
import { DebtsController } from './debts.controller';
import { DebtsService } from './debts.service';
import { DebtReminderCron } from './debt-reminder.cron';
import { CurrencyExchangeModule } from '../currency-exchange/currency-exchange.module';

@Module({
  imports: [CurrencyExchangeModule],
  controllers: [DebtsController],
  providers: [DebtsService, DebtReminderCron],
  exports: [DebtsService],
})
export class DebtsModule {}
