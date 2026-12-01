import { ConfigService } from '@nestjs/config';
export interface SlackOAuthResult {
    teamId: string;
    teamName?: string;
    botToken: string;
    botUserId: string;
    appId?: string;
    enterpriseId?: string;
    scope?: string;
    installedBySlackUserId?: string;
}
export declare class SlackOAuthService {
    private readonly logger;
    private readonly clientId;
    private readonly clientSecret;
    private readonly redirectUrl;
    private readonly client;
    constructor(config: ConfigService);
    isConfigured(): boolean;
    buildAuthorizeUrl(state: string): string;
    exchangeCode(code: string): Promise<SlackOAuthResult>;
}
