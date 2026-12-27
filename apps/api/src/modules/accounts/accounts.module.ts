import { Module } from '@nestjs/common';
import { AccountsController } from './accounts.controller';
import { AccountsService } from './accounts.service';
import { AccountInvitationsService } from './account-invitations.service';
import { AccountMembersService } from './account-members.service';
import { AccountNoticeService } from './account-notice.service';
import { AccountOwnershipService } from './account-ownership.service';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { FamilyFeedModule } from '../family-feed/family-feed.module';

@Module({
  imports: [SubscriptionsModule, FamilyFeedModule],
  controllers: [AccountsController],
  providers: [AccountsService, AccountInvitationsService, AccountMembersService, AccountNoticeService, AccountOwnershipService],
  exports: [AccountsService],
})
export class AccountsModule {}
