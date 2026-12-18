import { Module, forwardRef } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AdminAnalyticsService } from './admin-analytics.service';
import { AdminChatFeedbackService } from './admin-chat-feedback.service';
import { AdminNotificationService } from './admin-notification.service';
import { AdminGuard } from './admin.guard';
import { AdminGateway } from './admin.gateway';
import { ReferralsModule } from '../referrals/referrals.module';
import { AdminInvestorMetricsService } from './admin-investor-metrics.service';
import { AdminActivationService } from './admin-activation.service';
import { AdminGroupMetricsService } from './admin-group-metrics.service';
import { AdminOAuthClientsController } from './admin-oauth-clients.controller';
import { AdminOAuthClientsService } from './admin-oauth-clients.service';
import { GroupsModule } from '../groups/groups.module';

@Module({
  imports: [
    JwtModule.register({}),
    forwardRef(() => ReferralsModule),
    GroupsModule, // GroupOwnershipService for deactivate / delete (ABA-650)
  ],
  controllers: [AdminController, AdminOAuthClientsController],
  providers: [AdminService, AdminAnalyticsService, AdminNotificationService, AdminInvestorMetricsService, AdminActivationService, AdminGroupMetricsService, AdminChatFeedbackService, AdminOAuthClientsService, AdminGuard, AdminGateway],
  exports: [AdminService, AdminAnalyticsService, AdminNotificationService, AdminGateway],
})
export class AdminModule {}
