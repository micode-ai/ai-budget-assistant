import { CacheService } from '../../common/cache/cache.service';
import type { AccountRole, AuthenticatedUser } from '../../common/types';
import { PrismaService } from '../../database/prisma.service';
import { type PublicScope } from '../oauth/oauth-scopes';
import { PublicApiError } from './public-api-error';
import { PublicApiRateLimitService } from './public-api-rate-limit.service';
export type AuthorizerErrorHints = Pick<PublicApiError, 'wwwAuthenticate' | 'retryAfterSec' | 'rateLimit'>;
export interface AuthorizeOptions {
    requiredScopes: PublicScope[];
    tokenOnly: boolean;
    connectionLevel: boolean;
    accountId: string | null;
    resource: string | null;
    consumeRateLimit?: boolean;
}
export interface AuthorizedContext {
    user: AuthenticatedUser;
    oauth: {
        clientDbId: string;
        clientName: string;
        grantId: string;
        scopes: PublicScope[];
        grantAccountIds: string[];
        encryptionTier: number;
    };
    accountId?: string;
    accountRole?: AccountRole;
    monthAnchorDay?: number | null;
    rateLimit: {
        limit: number;
        remaining: number;
    };
}
export declare class PublicApiAuthorizer {
    private readonly prisma;
    private readonly cache;
    private readonly rateLimit;
    private readonly logger;
    constructor(prisma: PrismaService, cache: CacheService, rateLimit: PublicApiRateLimitService);
    authorize(bearer: string | null, opts: AuthorizeOptions): Promise<AuthorizedContext>;
    private authorizeAccount;
    private stampLastUsed;
}
export declare function resolveAccountId(raw: string | string[] | undefined, distinct: string[] | undefined, grantAccountIds: readonly string[]): string;
