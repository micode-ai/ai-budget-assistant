import Redis from 'ioredis';
import { CategoriesService } from '../../categories/categories.service';
import { WhatsAppClientService } from '../whatsapp-client.service';
import { WhatsAppUserState } from '../types';
export declare class CategoryHandler {
    private readonly categoriesService;
    private readonly whatsappClient;
    private readonly redis;
    private readonly logger;
    constructor(categoriesService: CategoriesService, whatsappClient: WhatsAppClientService, redis: Redis);
    handle(args: string, userState: WhatsAppUserState): Promise<void>;
    handleList(userState: WhatsAppUserState): Promise<void>;
    handleTypeCallback(type: 'expense' | 'income', shortId: string, userState: WhatsAppUserState): Promise<void>;
    handleDeleteCallback(categoryId: string, userState: WhatsAppUserState): Promise<void>;
    private createCategory;
}
