import { PrismaService } from '../../database/prisma.service';
import { SupportEmailService } from './support-email.service';
export declare const SUPPORT_EMAIL_DELAY_MS: number;
export declare class SupportEmailCron {
    private readonly prisma;
    private readonly email;
    private readonly logger;
    constructor(prisma: PrismaService, email: SupportEmailService);
    handleUnreadReplyEmails(now?: Date): Promise<number>;
}
