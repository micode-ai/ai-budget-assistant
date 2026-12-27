import { LIVE_ACCOUNT } from '../../common/utils/account-state';
import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import * as pi18n from '../notifications/policy-renewal-i18n';
import { paginateById } from '../../common/utils/paginate';
import { logFireAndForget } from '../../common/utils/fire-and-forget';
import { policyReminderDays } from './policy-renewal.util';

const BATCH_SIZE = 500;

/** Push 30 and 7 days before an insurance policy renews — while there is still time to compare offers. */
@Injectable()
export class PolicyRenewalCron {
  private readonly logger = new Logger(PolicyRenewalCron.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  @Cron('15 9 * * *')
  async run(): Promise<void> {
    const today = new Date();
    const pages = paginateById(
      (cursor) =>
        this.prisma.userSubscription.findMany({
          where: {
            isActive: true,
            policyType: { not: null },
            account: LIVE_ACCOUNT,
            // A sold car's policy stays on record but stops reminding.
            OR: [{ vehicleId: null }, { vehicle: { archivedAt: null } }],
          },
          include: { account: { include: { members: { select: { userId: true } } } } },
          take: BATCH_SIZE,
          orderBy: { id: 'asc' },
          ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        }),
      BATCH_SIZE,
    );

    let sent = 0;
    for await (const policies of pages) {
      for (const policy of policies) {
        const days = policyReminderDays(policy, today);
        if (days === null) continue;
        const { id, name } = policy;
        for (const { userId } of policy.account.members) {
          sent++;
          this.notifications
            .sendToUser(
              userId,
              (lang) => pi18n.policyRenewalTitle(lang, { name, days }),
              (lang) => pi18n.policyRenewalBody(lang),
              { subscriptionId: id },
              'subscription_renewal',
            )
            .catch(logFireAndForget(this.logger, 'PolicyRenewalCron.sendToUser'));
        }
      }
    }
    this.logger.log(`policy renewal reminders: ${sent} sent`);
  }
}
