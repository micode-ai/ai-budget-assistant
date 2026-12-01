import Redis from 'ioredis';
import { ChatService } from '../../ai/services/chat.service';
import { WhatsAppLinkService } from '../whatsapp-link.service';
import { PrismaService } from '../../../database/prisma.service';
import { UsageTrackingService } from '../../subscriptions/usage-tracking.service';
import { WhatsAppClientService } from '../whatsapp-client.service';
import { ChartDeliveryService } from '../../charts/chart-delivery.service';
import { WhatsAppUserState } from '../types';
export declare class ChatHandler {
    private readonly chatService;
    private readonly linkService;
    private readonly prisma;
    private readonly subscriptionsService;
    private readonly whatsAppClient;
    private readonly redis;
    private readonly chartDelivery;
    private readonly logger;
    constructor(chatService: ChatService, linkService: WhatsAppLinkService, prisma: PrismaService, subscriptionsService: UsageTrackingService, whatsAppClient: WhatsAppClientService, redis: Redis, chartDelivery: ChartDeliveryService);
    handleText(text: string, userState: WhatsAppUserState): Promise<void>;
    handleConfirmCallback(shortId: string, userState: WhatsAppUserState): Promise<void>;
    handleRejectCallback(shortId: string, userState: WhatsAppUserState): Promise<void>;
}
