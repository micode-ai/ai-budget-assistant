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
var OAuthAuthorizeService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.OAuthAuthorizeService = exports.CONNECTED_APPS_URL = void 0;
exports.redirectHostOf = redirectHostOf;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const mail_service_1 = require("../mail/mail.service");
const oauth_clients_service_1 = require("./oauth-clients.service");
const oauth_grants_service_1 = require("./oauth-grants.service");
const oauth_scopes_1 = require("./oauth-scopes");
const oauth_crypto_util_1 = require("./oauth-crypto.util");
const oauth_code_1 = require("./oauth-code");
const oauth_resource_util_1 = require("./oauth-resource.util");
const oauth_scope_policy_1 = require("./oauth-scope-policy");
exports.CONNECTED_APPS_URL = 'https://app.ai-budget.pl/settings/connected-apps';
const CONNECTED_MAIL_DEDUPE_SEC = 86_400;
const S256_CHALLENGE = /^[A-Za-z0-9_-]{43}$/;
function redirectHostOf(uri) {
    try {
        const host = new URL(uri).hostname.toLowerCase();
        return /^[a-z0-9.:[\]-]+$/.test(host) ? host : null;
    }
    catch {
        return null;
    }
}
function oauthError(error, description) {
    return new common_1.BadRequestException({ error, error_description: description });
}
let OAuthAuthorizeService = OAuthAuthorizeService_1 = class OAuthAuthorizeService {
    constructor(prisma, clients, grants, cache, mail, config) {
        this.prisma = prisma;
        this.clients = clients;
        this.grants = grants;
        this.cache = cache;
        this.mail = mail;
        this.config = config;
        this.logger = new common_1.Logger(OAuthAuthorizeService_1.name);
    }
    async preview(userId, q) {
        const { client, scopes, redirectUri } = await this.validate(q, { check: true, value: q.response_type });
        const [developer, memberships, connectedRows] = await Promise.all([
            client.ownerUserId
                ? this.prisma.user.findUnique({ where: { id: client.ownerUserId }, select: { name: true } })
                : Promise.resolve(null),
            this.prisma.accountMember.findMany({
                where: { userId, account: { isActive: true } },
                include: { account: { select: { id: true, name: true, type: true, encryptionTier: true } } },
                orderBy: { joinedAt: 'asc' },
            }),
            this.prisma.oAuthGrantAccount.findMany({
                where: { grant: { clientId: client.id, userId, revokedAt: null } },
                select: { accountId: true },
            }),
        ]);
        const connected = new Set(connectedRows.map((r) => r.accountId));
        return {
            app: {
                name: client.name,
                logoUrl: client.logoUrl,
                homepageUrl: client.homepageUrl,
                privacyPolicyUrl: client.privacyPolicyUrl,
                isVerified: client.isVerified,
                developerName: developer?.name ?? null,
                registeredByAssistant: client.source === 'mcp_dcr',
                redirectHost: client.source === 'mcp_dcr' ? redirectHostOf(redirectUri) : null,
            },
            scopes,
            accounts: memberships.map((m) => {
                const encrypted = m.account.encryptionTier >= 2;
                const viewer = m.role === 'viewer';
                return {
                    id: m.account.id,
                    name: m.account.name,
                    type: m.account.type,
                    role: m.role,
                    selectable: !encrypted && !viewer,
                    reason: encrypted ? 'encrypted' : viewer ? 'viewer' : null,
                    readOnly: m.account.encryptionTier === 1,
                    connected: connected.has(m.account.id),
                };
            }),
        };
    }
    async approve(userId, dto) {
        if (dto.decision === 'deny') {
            const { redirectUri } = await this.validateClientAndRedirect(dto.client_id, dto.redirect_uri);
            return { redirectTo: buildRedirect(redirectUri, { error: 'access_denied' }, dto.state) };
        }
        const req = await this.validate(dto, { check: false });
        const accountIds = [...new Set(dto.account_ids ?? (dto.account_id ? [dto.account_id] : []))];
        if (accountIds.length === 0)
            throw oauthError('invalid_request', 'account_ids is required');
        const memberships = [];
        for (const accountId of accountIds) {
            const membership = await this.prisma.accountMember.findFirst({
                where: { userId, accountId, account: { isActive: true } },
                include: {
                    account: { select: { id: true, name: true, encryptionTier: true } },
                    user: { select: { name: true, email: true, language: true } },
                },
            });
            if (!membership) {
                throw new common_1.ForbiddenException({ error: 'access_denied', error_description: 'not a member of this account' });
            }
            if (membership.role !== 'owner' && membership.role !== 'editor') {
                throw new common_1.ForbiddenException({ error: 'access_denied', error_description: 'only an owner or editor can connect an app' });
            }
            if (membership.account.encryptionTier >= 2) {
                throw new common_1.ForbiddenException({ error: 'account_encrypted', error_description: 'this account is end-to-end encrypted' });
            }
            memberships.push(membership);
        }
        const { grant, addedAccountIds } = await this.grants.replaceActive(req.client.id, userId, accountIds, req.scopes);
        if (addedAccountIds.length > 0) {
            const added = memberships
                .filter((m) => addedAccountIds.includes(m.account.id))
                .map((m) => ({ id: m.account.id, name: m.account.name, grantorRole: m.role }));
            void this.notifyConnected({
                clientDbId: req.client.id,
                appName: req.client.name,
                grantorId: userId,
                grantor: memberships[0].user,
                added,
            }).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'OAuthAuthorizeService.notifyConnected'));
        }
        const code = (0, oauth_crypto_util_1.generateToken)('aba_ac_');
        const payload = {
            grantId: grant.id,
            clientDbId: req.client.id,
            redirectUri: req.redirectUri,
            codeChallenge: req.codeChallenge,
            scopes: req.scopes,
            ...(req.resource !== null ? { resource: req.resource } : {}),
        };
        try {
            await this.cache.setStrict((0, oauth_code_1.oauthCodeKey)((0, oauth_crypto_util_1.sha256Hex)(code)), payload, oauth_code_1.OAUTH_CODE_TTL_SEC);
        }
        catch (e) {
            this.logger.warn(`authorization code store failed: ${e.message}`);
            throw new common_1.ServiceUnavailableException({
                error: 'temporarily_unavailable',
                error_description: 'please try again',
            });
        }
        return { redirectTo: buildRedirect(req.redirectUri, { code }, dto.state) };
    }
    async validate(q, responseType) {
        const { client, redirectUri } = await this.validateClientAndRedirect(q.client_id, q.redirect_uri);
        if (responseType.check) {
            if (!responseType.value)
                throw oauthError('invalid_request', 'response_type is required');
            if (responseType.value !== 'code')
                throw oauthError('unsupported_response_type', 'response_type must be code');
        }
        if (!q.code_challenge)
            throw oauthError('invalid_request', 'code_challenge is required');
        if (q.code_challenge_method !== 'S256') {
            throw oauthError('invalid_request', 'code_challenge_method must be S256');
        }
        if (!S256_CHALLENGE.test(q.code_challenge)) {
            throw oauthError('invalid_request', 'code_challenge must be a base64url SHA-256 (43 characters)');
        }
        let scopes;
        try {
            const fallback = (q.scope ?? '').trim() === '' ? (0, oauth_scope_policy_1.defaultScopesForClient)(client) : null;
            scopes = fallback ?? (0, oauth_scopes_1.parseScopeParam)(q.scope ?? '');
            (0, oauth_scope_policy_1.assertScopesAllowedForClient)(client, scopes);
        }
        catch (e) {
            if (e instanceof oauth_scopes_1.InvalidScopeError)
                throw oauthError('invalid_scope', e.message);
            throw e;
        }
        let resource;
        try {
            resource = (0, oauth_resource_util_1.parseResourceParam)(q.resource, this.config);
            (0, oauth_resource_util_1.assertClientResource)(client, resource);
        }
        catch (e) {
            if (e instanceof oauth_resource_util_1.InvalidTargetError)
                throw oauthError('invalid_target', e.message);
            throw e;
        }
        return { client, redirectUri, scopes, codeChallenge: q.code_challenge, resource };
    }
    async validateClientAndRedirect(clientId, redirectUri) {
        if (!clientId)
            throw oauthError('invalid_request', 'client_id is required');
        if (!redirectUri)
            throw oauthError('invalid_request', 'redirect_uri is required');
        const client = await this.clients.findActiveByClientId(clientId);
        if (!client || client.status === 'blocked')
            throw oauthError('invalid_client', 'unknown or blocked client');
        if (!client.redirectUris.includes(redirectUri)) {
            throw oauthError('invalid_redirect_uri', 'redirect_uri is not registered for this client');
        }
        return { client, redirectUri };
    }
    async notifyConnected(p) {
        const surviving = [];
        for (const a of p.added) {
            let first = true;
            try {
                first = await this.cache.setIfAbsentStrict(`oauth:mail:connected:${p.clientDbId}:${a.id}`, CONNECTED_MAIL_DEDUPE_SEC);
            }
            catch (e) {
                this.logger.warn(`connected-mail dedupe unavailable, sending anyway: ${e.message}`);
            }
            if (first)
                surviving.push(a);
        }
        if (surviving.length === 0)
            return;
        const send = (r, names) => void this.mail
            .sendAppConnectedEmail({
            to: r.email,
            lang: r.language,
            appName: p.appName,
            accountNames: names,
            connectedByName: p.grantor.name,
            manageUrl: exports.CONNECTED_APPS_URL,
        })
            .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'OAuthAuthorizeService.sendAppConnectedEmail'));
        send(p.grantor, surviving.map((a) => a.name));
        const byOwner = new Map();
        for (const a of surviving.filter((x) => x.grantorRole === 'editor')) {
            const owners = await this.prisma.accountMember.findMany({
                where: { accountId: a.id, role: 'owner', userId: { not: p.grantorId } },
                include: { user: { select: { email: true, language: true } } },
            });
            for (const o of owners) {
                const entry = byOwner.get(o.userId) ?? { user: o.user, names: [] };
                entry.names.push(a.name);
                byOwner.set(o.userId, entry);
            }
        }
        for (const { user, names } of byOwner.values())
            send(user, names);
    }
};
exports.OAuthAuthorizeService = OAuthAuthorizeService;
exports.OAuthAuthorizeService = OAuthAuthorizeService = OAuthAuthorizeService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        oauth_clients_service_1.OAuthClientsService,
        oauth_grants_service_1.OAuthGrantsService,
        cache_service_1.CacheService,
        mail_service_1.MailService,
        config_1.ConfigService])
], OAuthAuthorizeService);
function buildRedirect(redirectUri, params, state) {
    const url = new URL(redirectUri);
    for (const [k, v] of Object.entries(params))
        url.searchParams.set(k, v);
    if (state !== undefined && state !== '')
        url.searchParams.set('state', state);
    return url.toString();
}
//# sourceMappingURL=oauth-authorize.service.js.map