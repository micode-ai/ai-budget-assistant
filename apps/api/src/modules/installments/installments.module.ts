import { Module } from '@nestjs/common';
import { InstallmentsController } from './installments.controller';
import { InstallmentsService } from './installments.service';
import { InstallmentReminderCron } from './installment-reminder.cron';
import { ExpensesModule } from '../expenses/expenses.module';

@Module({
  // ExpenseCreatedHooksService: a paid instalment books an expense through the same post-create hooks.
  imports: [ExpensesModule],
  controllers: [InstallmentsController],
  providers: [InstallmentsService, InstallmentReminderCron],
  exports: [InstallmentsService],
})
export class InstallmentsModule {}
