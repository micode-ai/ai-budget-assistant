import type { Response } from 'express';
import { OAuthTokenService, type OAuthBody } from './oauth-token.service';
export declare class OAuthTokenController {
    private readonly tokens;
    constructor(tokens: OAuthTokenService);
    token(body: OAuthBody, authorization: string | undefined, res: Response): Promise<import("./oauth-token.service").TokenResponse>;
    revoke(body: OAuthBody, authorization: string | undefined, res: Response): Promise<Record<string, never>>;
}
