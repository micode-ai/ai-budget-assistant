import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { MailService } from '../mail/mail.service';
import { NotificationsService } from '../notifications/notifications.service';
import { toIntlLocale } from '../../common/utils/app-locale';
import { accountNoticeCopy } from './account-notice-i18n';

export type AccountNoticeEvent = 'deleted' | 'restored' | 'archived' | 'unarchived';

/** Tells the other members of an account that its owner deleted, restored, archived or unarchived it. */
@Injectable()
export class AccountNoticeService {
  private readonly logger = new Logger(AccountNoticeService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly notifications: NotificationsService,
  ) {}

  async notify(event: AccountNoticeEvent, accountId: string, actorId: string, until?: Date): Promise<void> {
    const members = await this.prisma.accountMember.findMany({
      where: { accountId, userId: { not: actorId } },
      select: { user: { select: { id: true, email: true, language: true, timezone: true } } },
    });
    if (members.length === 0) return;

    const [account, actor] = await Promise.all([
      this.prisma.account.findUnique({ where: { id: accountId }, select: { name: true } }),
      this.prisma.user.findUnique({ where: { id: actorId }, select: { name: true } }),
    ]);
    if (!account || !actor) return;

    for (const { user } of members) {
      const copy = accountNoticeCopy(user.language)[event]({
        owner: actor.name,
        account: account.name,
        date: until ? formatDate(until, user.language, user.timezone) : '',
      });
      // One member's failure must not cost the others their notice.
      const results = await Promise.allSettled([
        this.notifications.sendToUser(
          user.id,
          copy.title,
          copy.body,
          { accountId },
          `account_${event}` as const,
        ),
        this.mail.sendAccountNoticeEmail({
          to: user.email,
          subject: `${copy.title} — AI Budget`,
          heading: copy.title,
          body: copy.body,
        }),
      ]);
      for (const r of results) {
        if (r.status === 'rejected') this.logger.warn(`Account ${event} notice failed: ${String(r.reason)}`);
      }
    }
  }
}

/** The date in the member's own language and timezone; a bad stored timezone falls back to UTC. */
function formatDate(date: Date, lang: string | null, timezone: string | null): string {
  const format = (timeZone: string) =>
    new Intl.DateTimeFormat(toIntlLocale(lang ?? 'en'), { dateStyle: 'long', timeZone }).format(date);
  try {
    return format(timezone || 'UTC');
  } catch {
    return format('UTC');
  }
}
