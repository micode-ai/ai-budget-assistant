import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';
export declare class MailUnsubscribeController {
    private readonly prisma;
    private readonly config;
    constructor(prisma: PrismaService, config: ConfigService);
    unsubscribeLink(userId?: string, token?: string): Promise<string>;
    oneClick(userId?: string, token?: string): Promise<{
        ok: true;
    }>;
    supportUnsubscribeLink(userId?: string, token?: string): Promise<string>;
    supportOneClick(userId?: string, token?: string): Promise<{
        ok: true;
    }>;
    private unsubscribeSupport;
    private unsubscribe;
}
