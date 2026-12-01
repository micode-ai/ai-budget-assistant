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
var OAuthTokenService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.OAuthTokenService = exports.OAuthTokenError = exports.OAUTH_TOKEN_ERROR_CODES = exports.TOKEN_RATE_LIMIT_PER_MIN = exports.REFRESH_TOKEN_TTL_MS = exports.ACCESS_TOKEN_TTL_SEC = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const oauth_clients_service_1 = require("./oauth-clients.service");
const oauth_grants_service_1 = require("./oauth-grants.service");
const oauth_crypto_util_1 = require("./oauth-crypto.util");
const oauth_code_1 = require("./oauth-code");
const oauth_scopes_1 = require("./oauth-scopes");
const oauth_grant_accounts_util_1 = require("./oauth-grant-accounts.util");
const oauth_resource_util_1 = require("./oauth-resource.util");
const oauth_scope_policy_1 = require("./oauth-scope-policy");
exports.ACCESS_TOKEN_TTL_SEC = 3600;
exports.REFRESH_TOKEN_TTL_MS = 90 * 24 * 60 * 60 * 1000;
exports.TOKEN_RATE_LIMIT_PER_MIN = 30;
const TOKEN_RATE_WINDOW_MS = 60_000;
exports.OAUTH_TOKEN_ERROR_CODES = [
    'invalid_request',
    'invalid_client',
    'invalid_grant',
    'unsupported_grant_type',
    'invalid_scope',
    'invalid_target',
    'slow_down',
    'temporarily_unavailable',
];
class OAuthTokenError extends common_1.HttpException {
    constructor(code, description, status = common_1.HttpStatus.BAD_REQUEST) {
        super({ error: code, error_description: description }, status);
        this.code = code;
    }
}
exports.OAuthTokenError = OAuthTokenError;
const err = {
    request: (d) => new OAuthTokenError('invalid_request', d),
    client: (d) => new OAuthTokenError('invalid_client', d, common_1.HttpStatus.UNAUTHORIZED),
    grant: (d) => new OAuthTokenError('invalid_grant', d),
    unavailable: () => new OAuthTokenError('temporarily_unavailable', 'please try again', common_1.HttpStatus.SERVICE_UNAVAILABLE),
};
function param(body, name) {
    const v = body?.[name];
    if (v === undefined || v === null || v === '')
        return undefined;
    if (typeof v !== 'string')
        throw err.request(`${name} must be a single string`);
    return v;
}
function required(body, name) {
    const v = param(body, name);
    if (v === undefined)
        throw err.request(`${name} is required`);
    return v;
}
function formDecode(s) {
    return decodeURIComponent(s.replace(/\+/g, ' '));
}
function parseBasic(header) {
    if (!header)
        return null;
    const m = /^Basic\s+(\S+)\s*$/i.exec(header);
    if (!m)
        return null;
    const decoded = Buffer.from(m[1], 'base64').toString('utf8');
    const colon = decoded.indexOf(':');
    if (colon < 0)
        throw err.client('malformed Basic credentials');
    try {
        return { id: formDecode(decoded.slice(0, colon)), secret: formDecode(decoded.slice(colon + 1)) };
    }
    catch {
        throw err.client('malformed Basic credentials');
    }
}
function checkResource(client, raw, bound, config) {
    try {
        (0, oauth_resource_util_1.assertResourceMatches)(raw, bound, config);
        (0, oauth_resource_util_1.assertClientResource)(client, bound);
    }
    catch (e) {
        if (e instanceof oauth_resource_util_1.InvalidTargetError)
            throw new OAuthTokenError('invalid_target', e.message);
        throw e;
    }
}
function checkClientScopes(client, scopes) {
    try {
        (0, oauth_scope_policy_1.assertScopesAllowedForClient)(client, scopes);
    }
    catch (e) {
        if (e instanceof oauth_scopes_1.InvalidScopeError)
            throw new OAuthTokenError('invalid_scope', e.message);
        throw e;
    }
}
let OAuthTokenService = OAuthTokenService_1 = class OAuthTokenService {
    constructor(prisma, cache, clients, grants, config) {
        this.prisma = prisma;
        this.cache = cache;
        this.clients = clients;
        this.grants = grants;
        this.config = config;
        this.logger = new common_1.Logger(OAuthTokenService_1.name);
    }
    async token(body, authorization) {
        const client = await this.authenticateClient(body, authorization);
        if (client.isConfidential)
            await this.rateLimit(client);
        const grantType = param(body, 'grant_type');
        if (!grantType)
            throw err.request('grant_type is required');
        if (grantType === 'authorization_code')
            return this.exchangeCode(client, body);
        if (grantType === 'refresh_token')
            return this.refresh(client, body);
        throw new OAuthTokenError('unsupported_grant_type', 'grant_type must be authorization_code or refresh_token');
    }
    async revoke(body, authorization) {
        const client = await this.authenticateClient(body, authorization);
        const token = required(body, 'token');
        param(body, 'token_type_hint');
        const row = await this.prisma.oAuthToken.findUnique({
            where: { tokenHash: (0, oauth_crypto_util_1.sha256Hex)(token) },
            include: { grant: { select: { clientId: true } } },
        });
        if (row && row.grant.clientId === client.id)
            await this.grants.revoke(row.grantId, 'client');
        return {};
    }
    issuePair(grantId, resource = null) {
        return this.issuePairWith(this.prisma, grantId, resource);
    }
    async issuePairWith(db, grantId, resource) {
        const accessToken = (0, oauth_crypto_util_1.generateToken)('aba_at_');
        const refreshToken = (0, oauth_crypto_util_1.generateToken)('aba_rt_');
        const now = Date.now();
        await db.oAuthToken.createMany({
            data: [
                { grantId, kind: 'access', tokenHash: (0, oauth_crypto_util_1.sha256Hex)(accessToken), expiresAt: new Date(now + exports.ACCESS_TOKEN_TTL_SEC * 1000), resource },
                { grantId, kind: 'refresh', tokenHash: (0, oauth_crypto_util_1.sha256Hex)(refreshToken), expiresAt: new Date(now + exports.REFRESH_TOKEN_TTL_MS), resource },
            ],
        });
        return { accessToken, refreshToken };
    }
    async exchangeCode(client, body) {
        const code = required(body, 'code');
        const redirectUri = required(body, 'redirect_uri');
        const verifier = required(body, 'code_verifier');
        const resourceParam = param(body, 'resource');
        let payload;
        try {
            payload = await this.cache.takeOnce((0, oauth_code_1.oauthCodeKey)((0, oauth_crypto_util_1.sha256Hex)(code)));
        }
        catch (e) {
            this.logger.warn(`authorization code read failed: ${e.message}`);
            throw err.unavailable();
        }
        if (!payload)
            throw err.grant('authorization code is invalid, expired or already used');
        if (payload.clientDbId !== client.id)
            throw err.grant('authorization code was issued to another client');
        if (!client.isConfidential)
            await this.rateLimit(client);
        if (payload.redirectUri !== redirectUri)
            throw err.grant('redirect_uri does not match the authorization request');
        if (!(0, oauth_crypto_util_1.verifyPkceS256)(verifier, payload.codeChallenge))
            throw err.grant('code_verifier does not match');
        const resource = payload.resource ?? null;
        checkResource(client, resourceParam, resource, this.config);
        const grant = await this.prisma.oAuthGrant.findUnique({ where: { id: payload.grantId } });
        const accountIds = await this.assertGrantUsable(grant, client);
        checkClientScopes(client, grant.scopes);
        const pair = await this.issuePair(grant.id, resource);
        return this.response(grant, accountIds, pair);
    }
    async refresh(client, body) {
        const presented = required(body, 'refresh_token');
        const scopeParam = param(body, 'scope');
        const resourceParam = param(body, 'resource');
        const row = await this.prisma.oAuthToken.findUnique({
            where: { tokenHash: (0, oauth_crypto_util_1.sha256Hex)(presented) },
            include: { grant: true },
        });
        if (!row || row.kind !== 'refresh')
            throw err.grant('refresh token is invalid');
        if (row.grant.clientId !== client.id)
            throw err.grant('refresh token is invalid');
        if (!client.isConfidential)
            await this.rateLimit(client);
        if (row.rotatedAt) {
            await this.reuseDetected(row.grantId);
            throw err.grant('refresh token is invalid');
        }
        if (row.expiresAt.getTime() <= Date.now())
            throw err.grant('refresh token has expired');
        const accountIds = await this.assertGrantUsable(row.grant, client);
        const resource = row.resource ?? null;
        checkResource(client, resourceParam, resource, this.config);
        checkClientScopes(client, row.grant.scopes);
        if (scopeParam !== undefined) {
            let requested;
            try {
                requested = (0, oauth_scopes_1.parseScopeParam)(scopeParam);
            }
            catch (e) {
                if (e instanceof oauth_scopes_1.InvalidScopeError)
                    throw new OAuthTokenError('invalid_scope', e.message);
                throw e;
            }
            const outside = requested.filter((s) => !row.grant.scopes.includes(s));
            if (outside.length > 0)
                throw new OAuthTokenError('invalid_scope', `scope exceeds the grant: ${outside.join(' ')}`);
        }
        const pair = await this.prisma.$transaction(async (tx) => {
            const { count } = await tx.oAuthToken.updateMany({
                where: { id: row.id, rotatedAt: null },
                data: { rotatedAt: new Date() },
            });
            if (count !== 1)
                return null;
            return this.issuePairWith(tx, row.grantId, resource);
        });
        if (!pair) {
            await this.reuseDetected(row.grantId);
            throw err.grant('refresh token is invalid');
        }
        return this.response(row.grant, accountIds, pair);
    }
    async reuseDetected(grantId) {
        this.logger.warn(`refresh token reuse detected; revoking grant ${grantId}`);
        await this.grants.revoke(grantId, 'reuse_detected');
    }
    async assertGrantUsable(grant, client) {
        if (!grant || grant.clientId !== client.id || grant.revokedAt)
            throw err.grant('grant is not active');
        const states = await (0, oauth_grant_accounts_util_1.loadGrantAccountStates)(this.prisma, grant.id, grant.userId);
        if (!states.some((s) => (0, oauth_grant_accounts_util_1.grantAccountStatus)(s).active))
            throw err.grant('no account of this connection is usable any more');
        return states.map((s) => s.id);
    }
    response(grant, accountIds, pair) {
        return {
            access_token: pair.accessToken,
            token_type: 'Bearer',
            expires_in: exports.ACCESS_TOKEN_TTL_SEC,
            refresh_token: pair.refreshToken,
            scope: grant.scopes.join(' '),
            account_ids: accountIds,
            ...(accountIds.length === 1 ? { account_id: accountIds[0] } : {}),
        };
    }
    async authenticateClient(body, authorization) {
        const basicCreds = parseBasic(authorization);
        const bodyId = param(body, 'client_id');
        const bodySecret = param(body, 'client_secret');
        let clientId;
        let secret;
        if (basicCreds) {
            if (bodyId !== undefined && bodyId !== basicCreds.id)
                throw err.request('client_id contradicts the Authorization header');
            if (bodySecret !== undefined && bodySecret !== basicCreds.secret) {
                throw err.request('client_secret contradicts the Authorization header');
            }
            clientId = basicCreds.id;
            secret = basicCreds.secret === '' ? undefined : basicCreds.secret;
        }
        else {
            clientId = bodyId;
            secret = bodySecret;
        }
        if (!clientId)
            throw err.client('client authentication is required');
        const client = await this.clients.findActiveByClientId(clientId);
        if (!client || client.status !== 'active')
            throw err.client('unknown or blocked client');
        if (client.isConfidential) {
            if (!secret || !this.clients.verifySecret(client, secret))
                throw err.client('client authentication failed');
        }
        else if (secret !== undefined) {
            throw err.client('a public client must not send a client secret');
        }
        return client;
    }
    async rateLimit(client) {
        let hits;
        try {
            hits = await this.cache.incrementWindow(`oauth:tok:${client.clientId}`, TOKEN_RATE_WINDOW_MS);
        }
        catch (e) {
            this.logger.warn(`token rate-limit counter failed: ${e.message}`);
            throw err.unavailable();
        }
        if (hits > exports.TOKEN_RATE_LIMIT_PER_MIN) {
            throw new OAuthTokenError('slow_down', 'too many token requests, retry later', common_1.HttpStatus.TOO_MANY_REQUESTS);
        }
    }
};
exports.OAuthTokenService = OAuthTokenService;
exports.OAuthTokenService = OAuthTokenService = OAuthTokenService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService,
        oauth_clients_service_1.OAuthClientsService,
        oauth_grants_service_1.OAuthGrantsService,
        config_1.ConfigService])
], OAuthTokenService);
//# sourceMappingURL=oauth-token.service.js.map