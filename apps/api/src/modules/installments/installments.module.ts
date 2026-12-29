import { Module } from '@nestjs/common';
import { InstallmentsController } from './installments.controller';
import { InstallmentsService } from './installments.service';
import { InstallmentReminderCron } from './installment-reminder.cron';
import { PaymentBillService } from './payment-bill.service';
import { UtilitiesModule } from '../utilities/utilities.module';
import { ExpensesModule } from '../expenses/expenses.module';

@Module({
  // ExpenseCreatedHooksService: a paid instalment books an expense through the same post-create hooks.
  // UtilitiesModule: a paid bill's consumption goes on the booked expense.
  imports: [ExpensesModule, UtilitiesModule],
  controllers: [InstallmentsController],
  providers: [InstallmentsService, InstallmentReminderCron, PaymentBillService],
  exports: [InstallmentsService, PaymentBillService],
})
export class InstallmentsModule {}
