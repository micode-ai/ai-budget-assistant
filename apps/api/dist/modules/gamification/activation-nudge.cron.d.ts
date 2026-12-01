import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { MailService } from '../mail/mail.service';
export declare function activationNudgeWindow(now: Date): {
    gte: Date;
    lt: Date;
};
export declare function activationEmailWindow(now: Date): {
    gte: Date;
    lt: Date;
};
export declare const ACTIVATION_EMAIL_CTA_URL = "https://app.ai-budget.pl/?src=email&loc=activation";
export declare class ActivationNudgeCron {
    private readonly prisma;
    private readonly notificationsService;
    private readonly mailService;
    private readonly config;
    private readonly logger;
    constructor(prisma: PrismaService, notificationsService: NotificationsService, mailService: MailService, config: ConfigService);
    handleActivationNudges(now?: Date): Promise<number>;
    handleActivationEmails(now?: Date): Promise<number>;
}
