import { ConfigService } from '@nestjs/config';
export declare class TelegramService {
    private readonly config;
    private readonly logger;
    private readonly botToken;
    private readonly chatId;
    private readonly projectPrefix;
    constructor(config: ConfigService);
    sendMessage(text: string): Promise<boolean>;
    sendDocument(buffer: Buffer, filename: string, caption: string): Promise<boolean>;
    notifyNewUser(name: string, email: string): void;
    notifyNewSubscription(userName: string, userEmail: string, tier: string): void;
}
