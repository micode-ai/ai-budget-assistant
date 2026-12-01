import { HttpException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { OAuthClientsService } from './oauth-clients.service';
import { OAuthGrantsService } from './oauth-grants.service';
export declare const ACCESS_TOKEN_TTL_SEC = 3600;
export declare const REFRESH_TOKEN_TTL_MS: number;
export declare const TOKEN_RATE_LIMIT_PER_MIN = 30;
export declare const OAUTH_TOKEN_ERROR_CODES: readonly ["invalid_request", "invalid_client", "invalid_grant", "unsupported_grant_type", "invalid_scope", "invalid_target", "slow_down", "temporarily_unavailable"];
export type OAuthTokenErrorCode = (typeof OAUTH_TOKEN_ERROR_CODES)[number];
export declare class OAuthTokenError extends HttpException {
    readonly code: OAuthTokenErrorCode;
    constructor(code: OAuthTokenErrorCode, description: string, status?: number);
}
export interface TokenResponse {
    access_token: string;
    token_type: 'Bearer';
    expires_in: number;
    refresh_token: string;
    scope: string;
    account_ids: string[];
    account_id?: string;
}
export type OAuthBody = Record<string, unknown>;
export declare class OAuthTokenService {
    private readonly prisma;
    private readonly cache;
    private readonly clients;
    private readonly grants;
    private readonly config;
    private readonly logger;
    constructor(prisma: PrismaService, cache: CacheService, clients: OAuthClientsService, grants: OAuthGrantsService, config: ConfigService);
    token(body: OAuthBody, authorization: string | undefined): Promise<TokenResponse>;
    revoke(body: OAuthBody, authorization: string | undefined): Promise<Record<string, never>>;
    issuePair(grantId: string, resource?: string | null): Promise<{
        accessToken: string;
        refreshToken: string;
    }>;
    private issuePairWith;
    private exchangeCode;
    private refresh;
    private reuseDetected;
    private assertGrantUsable;
    private response;
    private authenticateClient;
    private rateLimit;
}
