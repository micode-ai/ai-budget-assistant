import { PrismaService } from '../../database/prisma.service';
import { MailService } from '../mail/mail.service';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
export declare class ReportSchedulerService {
    private readonly prisma;
    private readonly mailService;
    private readonly exchangeRateService;
    private readonly logger;
    constructor(prisma: PrismaService, mailService: MailService, exchangeRateService: ExchangeRateService);
    private convertAmount;
    private sumWithConversion;
    processWeeklyEmails(): Promise<void>;
    processWeeklyEmailsForUser(userId: string): Promise<void>;
    private sendWeeklyEmailsForUser;
    processMonthlyDigests(now?: Date): Promise<void>;
    cleanupExpiredReports(): Promise<void>;
}
