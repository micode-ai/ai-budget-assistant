import { Global, Module } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { HeldPushReleaseCron } from './held-push-release.cron';
import { SharedActivityService } from './shared-activity.service';
import { NotificationHistoryService } from './notification-history.service';
import { NotificationHistoryController } from './notification-history.controller';

@Global()
@Module({
  controllers: [NotificationHistoryController],
  providers: [NotificationsService, NotificationHistoryService, SharedActivityService, HeldPushReleaseCron],
  exports: [NotificationsService, SharedActivityService],
})
export class NotificationsModule {}
