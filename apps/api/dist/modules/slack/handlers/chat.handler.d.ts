import Redis from 'ioredis';
import { ChatService } from '../../ai/services/chat.service';
import { SlackLinkService } from '../slack-link.service';
import { PrismaService } from '../../../database/prisma.service';
import { UsageTrackingService } from '../../subscriptions/usage-tracking.service';
import { SlackClientService } from '../slack-client.service';
import { ChartDeliveryService } from '../../charts/chart-delivery.service';
import { SlackUserState } from '../types';
export declare class ChatHandler {
    private readonly chatService;
    private readonly linkService;
    private readonly prisma;
    private readonly subscriptionsService;
    private readonly slackClient;
    private readonly redis;
    private readonly chartDelivery;
    private readonly logger;
    constructor(chatService: ChatService, linkService: SlackLinkService, prisma: PrismaService, subscriptionsService: UsageTrackingService, slackClient: SlackClientService, redis: Redis, chartDelivery: ChartDeliveryService);
    handleText(text: string, userState: SlackUserState, placeholderTs?: string): Promise<void>;
    handleConfirmCallback(shortId: string, userState: SlackUserState): Promise<void>;
    handleRejectCallback(shortId: string, userState: SlackUserState): Promise<void>;
}
