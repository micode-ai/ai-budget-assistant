import { ChatService } from '../../ai/services/chat.service';
import { PrismaService } from '../../../database/prisma.service';
import { TelegramLinkService } from '../telegram-link.service';
import { UsageTrackingService } from '../../subscriptions/usage-tracking.service';
import { CacheService } from '../../../common/cache/cache.service';
import { BotContext } from '../types';
import { ChartDeliveryService } from '../../charts/chart-delivery.service';
export declare class ChatHandler {
    private readonly chatService;
    private readonly linkService;
    private readonly prisma;
    private readonly subscriptionsService;
    private readonly cache;
    private readonly chartDelivery;
    private readonly logger;
    constructor(chatService: ChatService, linkService: TelegramLinkService, prisma: PrismaService, subscriptionsService: UsageTrackingService, cache: CacheService, chartDelivery: ChartDeliveryService);
    handleText(ctx: BotContext): Promise<void>;
    processMessage(ctx: BotContext, messageText: string): Promise<void>;
    handleConfirmCallback(ctx: BotContext, shortId: string): Promise<void>;
    handleRejectCallback(ctx: BotContext, shortId: string): Promise<void>;
}
