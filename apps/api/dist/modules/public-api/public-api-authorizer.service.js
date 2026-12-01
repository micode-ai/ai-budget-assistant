"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var PublicApiAuthorizer_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.PublicApiAuthorizer = void 0;
exports.resolveAccountId = resolveAccountId;
const common_1 = require("@nestjs/common");
const cache_service_1 = require("../../common/cache/cache.service");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const prisma_service_1 = require("../../database/prisma.service");
const oauth_crypto_util_1 = require("../oauth/oauth-crypto.util");
const oauth_grant_accounts_util_1 = require("../oauth/oauth-grant-accounts.util");
const oauth_scopes_1 = require("../oauth/oauth-scopes");
const public_api_error_1 = require("./public-api-error");
const public_api_rate_limit_service_1 = require("./public-api-rate-limit.service");
const ACCESS_PREFIX = 'aba_at_';
const LAST_USED_THROTTLE_SEC = 300;
const INVALID_TOKEN_CHALLENGE = 'Bearer error="invalid_token"';
let PublicApiAuthorizer = PublicApiAuthorizer_1 = class PublicApiAuthorizer {
    constructor(prisma, cache, rateLimit) {
        this.prisma = prisma;
        this.cache = cache;
        this.rateLimit = rateLimit;
        this.logger = new common_1.Logger(PublicApiAuthorizer_1.name);
    }
    async authorize(bearer, opts) {
        if (!bearer || !bearer.startsWith(ACCESS_PREFIX))
            throw invalidToken();
        const row = await this.prisma.oAuthToken.findUnique({
            where: { tokenHash: (0, oauth_crypto_util_1.sha256Hex)(bearer) },
            select: {
                kind: true,
                expiresAt: true,
                resource: true,
                grant: {
                    select: {
                        id: true,
                        userId: true,
                        scopes: true,
                        revokedAt: true,
                        client: {
                            select: { id: true, name: true, status: true, deletedAt: true, rateLimitPerGrant: true, rateLimitPerClient: true },
                        },
                        user: {
                            select: { id: true, email: true, name: true, currencyCode: true, timezone: true, defaultAccountId: true, isActive: true },
                        },
                        accounts: {
                            where: { account: { isActive: true } },
                            orderBy: [{ createdAt: 'asc' }, { accountId: 'asc' }],
                            select: { accountId: true, account: { select: { encryptionTier: true, monthAnchorDay: true } } },
                        },
                    },
                },
            },
        });
        if (!row || row.kind !== 'access' || row.expiresAt.getTime() <= Date.now())
            throw invalidToken();
        if ((row.resource ?? null) !== opts.resource)
            throw invalidToken();
        const { grant } = row;
        if (grant.revokedAt || grant.client.status !== 'active' || grant.client.deletedAt)
            throw invalidToken();
        if (!grant.user.isActive)
            throw invalidToken();
        if (grant.accounts.length === 0)
            throw invalidToken();
        const grantAccountIds = grant.accounts.map((a) => a.accountId);
        const grantScopes = grant.scopes.filter((s) => oauth_scopes_1.PUBLIC_SCOPES.includes(s));
        const required = opts.requiredScopes;
        if (!opts.tokenOnly && required.length === 0) {
            throw new public_api_error_1.PublicApiError(403, 'insufficient_scope', 'This request requires a scope the access token does not carry.');
        }
        if (required.some((s) => !grantScopes.includes(s))) {
            throw new public_api_error_1.PublicApiError(403, 'insufficient_scope', 'The access token does not carry the scope this request needs.', {
                required: [...new Set(required)],
            });
        }
        const limit = opts.consumeRateLimit === false
            ? { limit: 0, remaining: 0 }
            : await this.rateLimit.check(grant.id, grant.client.id, {
                perGrant: grant.client.rateLimitPerGrant,
                perClient: grant.client.rateLimitPerClient,
            });
        const rateLimit = { limit: limit.limit, remaining: limit.remaining };
        if ('retryAfterSec' in limit && limit.retryAfterSec !== undefined) {
            const err = new public_api_error_1.PublicApiError(429, 'rate_limited', 'Too many requests. Retry after the number of seconds in Retry-After.');
            err.rateLimit = rateLimit;
            err.retryAfterSec = limit.retryAfterSec;
            throw err;
        }
        const oauth = {
            clientDbId: grant.client.id,
            clientName: grant.client.name,
            grantId: grant.id,
            scopes: grantScopes,
            grantAccountIds,
        };
        const user = {
            id: grant.user.id,
            email: grant.user.email,
            name: grant.user.name,
            currencyCode: grant.user.currencyCode,
            timezone: grant.user.timezone,
            defaultAccountId: grant.user.defaultAccountId,
        };
        let context;
        if (opts.connectionLevel) {
            context = { user, oauth: { ...oauth, encryptionTier: 0 }, rateLimit };
        }
        else {
            try {
                context = await this.authorizeAccount(grant, opts.accountId, user, oauth, rateLimit);
            }
            catch (err) {
                if (err !== null && typeof err === 'object')
                    err.rateLimit = rateLimit;
                throw err;
            }
        }
        void this.stampLastUsed(grant.id).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'PublicApiAuthorizer.stampLastUsed'));
        return context;
    }
    async authorizeAccount(grant, wanted, user, oauth, rateLimit) {
        const accountId = resolveAccountId(wanted ?? undefined, undefined, oauth.grantAccountIds);
        const granted = grant.accounts.find((a) => a.accountId === accountId);
        const membership = await this.prisma.accountMember.findUnique({
            where: { accountId_userId: { accountId, userId: grant.userId } },
            select: { role: true },
        });
        if (!membership || !oauth_grant_accounts_util_1.GRANTING_ROLES.has(membership.role)) {
            throw new public_api_error_1.PublicApiError(403, 'grant_inactive', 'The user who connected this app no longer has write access to the account. Ask them to reconnect it.');
        }
        const encryptionTier = granted.account.encryptionTier;
        if (encryptionTier >= 2) {
            throw new public_api_error_1.PublicApiError(403, 'account_encrypted', 'This account is end-to-end encrypted and cannot be used through the API.');
        }
        return {
            user,
            oauth: { ...oauth, encryptionTier },
            accountId,
            accountRole: membership.role,
            monthAnchorDay: granted.account.monthAnchorDay ?? null,
            rateLimit,
        };
    }
    async stampLastUsed(grantId) {
        if (!(await this.cache.setIfAbsent(`oauth:lu:${grantId}`, LAST_USED_THROTTLE_SEC)))
            return;
        await this.prisma.oAuthGrant.updateMany({ where: { id: grantId }, data: { lastUsedAt: new Date() } });
    }
};
exports.PublicApiAuthorizer = PublicApiAuthorizer;
exports.PublicApiAuthorizer = PublicApiAuthorizer = PublicApiAuthorizer_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService,
        public_api_rate_limit_service_1.PublicApiRateLimitService])
], PublicApiAuthorizer);
function resolveAccountId(raw, distinct, grantAccountIds) {
    if (Array.isArray(raw) || (distinct?.length ?? 0) > 1 || (typeof raw === 'string' && raw.includes(','))) {
        throw new public_api_error_1.PublicApiError(400, 'validation_failed', 'The request is invalid.', {
            fields: { 'X-Account-Id': ['X-Account-Id must be sent at most once, with a single account id'] },
        });
    }
    const wanted = (raw ?? '').trim().toLowerCase();
    if (wanted === '') {
        if (grantAccountIds.length === 1)
            return grantAccountIds[0];
        throw new public_api_error_1.PublicApiError(400, 'account_required', 'This connection covers several accounts. Send the X-Account-Id header with one of the ids from GET /public/v1/accounts.');
    }
    const match = grantAccountIds.find((id) => id.toLowerCase() === wanted);
    if (!match)
        throw new public_api_error_1.PublicApiError(403, 'account_not_granted', 'This app is not connected to that account.');
    return match;
}
function invalidToken() {
    const err = new public_api_error_1.PublicApiError(401, 'invalid_token', 'The access token is missing, invalid, expired or revoked.');
    err.wwwAuthenticate = INVALID_TOKEN_CHALLENGE;
    return err;
}
//# sourceMappingURL=public-api-authorizer.service.js.map