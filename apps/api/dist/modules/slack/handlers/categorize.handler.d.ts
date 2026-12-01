import Redis from 'ioredis';
import { CategorizeBotService } from '../../ai/services/categorize-bot.service';
import { SlackClientService } from '../slack-client.service';
import { SlackUserState } from '../types';
export declare class CategorizeHandler {
    private readonly categorizeBotService;
    private readonly slackClient;
    private readonly redis;
    private readonly logger;
    constructor(categorizeBotService: CategorizeBotService, slackClient: SlackClientService, redis: Redis);
    handle(userState: SlackUserState): Promise<void>;
    handleYes(stepIndex: number, userState: SlackUserState): Promise<void>;
    handleNo(stepIndex: number, userState: SlackUserState): Promise<void>;
    handleStop(stepIndex: number, userState: SlackUserState): Promise<void>;
    private handleStep;
    private presentStep;
    private finish;
}
