import { OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { SupportMessage, SupportThread } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { SupportAdminService } from './support-admin.service';
import type { SupportForwarder, SupportForwarderUser } from './support-forwarder';
export declare class SupportTelegramService implements SupportForwarder, OnModuleInit {
    private readonly prisma;
    private readonly admin;
    private readonly logger;
    private readonly token?;
    private readonly chatId?;
    private readonly webhookUrl?;
    private readonly secret;
    private readonly adminUrl;
    constructor(config: ConfigService, prisma: PrismaService, admin: SupportAdminService);
    onModuleInit(): Promise<void>;
    verifySecret(token?: string): boolean;
    forwardUserMessage(message: SupportMessage, thread: SupportThread, user: SupportForwarderUser): Promise<void>;
    handleUpdate(update: unknown): Promise<void>;
    private buildCard;
    private say;
    private call;
}
