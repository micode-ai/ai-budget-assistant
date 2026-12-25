import { Module } from '@nestjs/common';
import { CloseOutController } from './close-out.controller';
import { CloseOutService } from './close-out.service';
import { CloseOutCron } from './close-out.cron';
import { InsightNotificationLedger } from '../insights/insight-notification-ledger.service';
import { InsightsModule } from '../insights/insights.module';

@Module({
  imports: [InsightsModule],
  controllers: [CloseOutController],
  providers: [CloseOutService, CloseOutCron, InsightNotificationLedger],
})
export class CloseOutModule {}
