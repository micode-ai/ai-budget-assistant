import { Context } from 'telegraf';
export interface TelegramUserState {
    userId: string;
    accountId: string;
    accountRole: 'owner' | 'editor' | 'viewer';
    conversationId: string | null;
    currencyCode: string;
    language: string;
    telegramUserId: string;
    accountName?: string;
    multiAccount?: boolean;
}
export interface BotContext extends Context {
    userState?: TelegramUserState;
}
