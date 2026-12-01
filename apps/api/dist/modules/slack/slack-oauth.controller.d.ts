import { Response } from 'express';
import Redis from 'ioredis';
import { SlackOAuthService } from './slack-oauth.service';
import { SlackInstallationService } from './slack-installation.service';
export declare class SlackOAuthController {
    private readonly oauth;
    private readonly installations;
    private readonly redis;
    private readonly logger;
    constructor(oauth: SlackOAuthService, installations: SlackInstallationService, redis: Redis);
    install(res: Response): Promise<void>;
    callback(code: string | undefined, state: string | undefined, error: string | undefined, res: Response): Promise<void>;
}
