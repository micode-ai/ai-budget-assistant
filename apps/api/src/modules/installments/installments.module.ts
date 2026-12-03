import { Module } from '@nestjs/common';
import { InstallmentsController } from './installments.controller';
import { InstallmentsService } from './installments.service';
import { InstallmentReminderCron } from './installment-reminder.cron';

@Module({
  controllers: [InstallmentsController],
  providers: [InstallmentsService, InstallmentReminderCron],
  exports: [InstallmentsService],
})
export class InstallmentsModule {}
