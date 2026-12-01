import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';
import { MailService } from '../mail/mail.service';
export declare const SUPPORT_EMAIL_CTA_URL = "https://app.ai-budget.pl/support?src=email&loc=support_reply";
export declare class SupportEmailService {
    private readonly prisma;
    private readonly mail;
    private readonly config;
    private readonly logger;
    constructor(prisma: PrismaService, mail: MailService, config: ConfigService);
    sendUnreadReplyEmail(threadId: string, olderThan?: Date, now?: Date): Promise<boolean>;
    private release;
}
