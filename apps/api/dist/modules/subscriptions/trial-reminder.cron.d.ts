import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { MailService } from '../mail/mail.service';
export declare class TrialReminderCron {
    private readonly prisma;
    private readonly notificationsService;
    private readonly mailService;
    private readonly logger;
    constructor(prisma: PrismaService, notificationsService: NotificationsService, mailService: MailService);
    handleTrialReminder(): Promise<void>;
}
