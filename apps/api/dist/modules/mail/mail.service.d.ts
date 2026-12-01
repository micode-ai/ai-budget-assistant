import { ConfigService } from '@nestjs/config';
export declare class MailService {
    private readonly config;
    private readonly logger;
    private transporter;
    constructor(config: ConfigService);
    private get from();
    sendMail(to: string, subject: string, html: string, unsubscribeUrl?: string): Promise<boolean>;
    sendInvitationEmail(params: {
        to: string;
        inviterName: string;
        accountName: string;
        inviteCode: string;
        role: string;
        expiresAt: Date;
    }): Promise<boolean>;
    sendVerificationEmail(to: string, code: string): Promise<boolean>;
    sendWeeklyReport(params: {
        to: string;
        userName: string;
        accountName: string;
        periodLabel: string;
        totalIncome: number;
        totalExpenses: number;
        savingsRate: number;
        topCategories: Array<{
            name: string;
            amount: number;
            percentage: number;
        }>;
        currencyCode: string;
    }): Promise<boolean>;
    sendMonthlyDigest(params: {
        to: string;
        userName: string;
        accountName: string;
        periodLabel: string;
        totalIncome: number;
        totalExpenses: number;
        savingsRate: number;
        topCategories: Array<{
            name: string;
            amount: number;
            percentage: number;
        }>;
        incomeChange: number;
        expenseChange: number;
        currencyCode: string;
    }): Promise<boolean>;
    sendAppConnectedEmail(params: {
        to: string;
        lang: string | null | undefined;
        appName: string;
        accountNames: string[];
        connectedByName: string;
        manageUrl: string;
    }): Promise<boolean>;
    sendActivationEmail(params: {
        to: string;
        lang: string | null | undefined;
        name: string;
        ctaUrl: string;
        unsubscribeUrl: string;
    }): Promise<boolean>;
    sendSupportReplyEmail(params: {
        to: string;
        lang: string | null | undefined;
        name: string;
        replies: {
            text: string;
            original: string | null;
        }[];
        ctaUrl: string;
        unsubscribeUrl: string;
    }): Promise<boolean>;
}
