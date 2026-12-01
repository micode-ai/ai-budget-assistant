import Redis from 'ioredis';
import { CategoriesService } from '../../categories/categories.service';
import { SlackClientService } from '../slack-client.service';
import { SlackUserState } from '../types';
export declare class CategoryHandler {
    private readonly categoriesService;
    private readonly slackClient;
    private readonly redis;
    private readonly logger;
    constructor(categoriesService: CategoriesService, slackClient: SlackClientService, redis: Redis);
    handle(args: string, userState: SlackUserState): Promise<void>;
    handleList(userState: SlackUserState): Promise<void>;
    handleTypeCallback(type: 'expense' | 'income', shortId: string, userState: SlackUserState): Promise<void>;
    handleDeleteCallback(categoryId: string, userState: SlackUserState): Promise<void>;
    private createCategory;
}
