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
Object.defineProperty(exports, "__esModule", { value: true });
exports.PublicApiAuthGuard = void 0;
exports.readBearer = readBearer;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const core_1 = require("@nestjs/core");
const cache_service_1 = require("../../../common/cache/cache.service");
const prisma_service_1 = require("../../../database/prisma.service");
const oauth_config_1 = require("../../oauth/oauth.config");
const connection_level_decorator_1 = require("../decorators/connection-level.decorator");
const require_scopes_decorator_1 = require("../decorators/require-scopes.decorator");
const token_only_decorator_1 = require("../decorators/token-only.decorator");
const public_api_authorizer_service_1 = require("../public-api-authorizer.service");
const public_api_rate_limit_service_1 = require("../public-api-rate-limit.service");
const REPEATED_ACCOUNT_HEADER = ',';
let PublicApiAuthGuard = class PublicApiAuthGuard {
    constructor(config, prisma, cache, rateLimit, reflector) {
        this.config = config;
        this.reflector = reflector;
        this.authorizer = new public_api_authorizer_service_1.PublicApiAuthorizer(prisma, cache, rateLimit);
    }
    async canActivate(context) {
        if (!(0, oauth_config_1.isPublicApiEnabled)(this.config))
            throw new common_1.NotFoundException();
        const http = context.switchToHttp();
        const req = http.getRequest();
        const res = http.getResponse();
        const tokenOnly = this.reflector.getAllAndOverride(token_only_decorator_1.TOKEN_ONLY_KEY, [context.getHandler(), context.getClass()]) === true;
        const requiredScopes = this.reflector.getAllAndMerge(require_scopes_decorator_1.REQUIRE_SCOPES_KEY, [context.getClass(), context.getHandler()]) ?? [];
        const connectionLevel = this.reflector.getAllAndOverride(connection_level_decorator_1.CONNECTION_LEVEL_KEY, [context.getHandler(), context.getClass()]) === true;
        let ctx;
        try {
            ctx = await this.authorizer.authorize(readBearer(req.headers?.authorization), {
                requiredScopes,
                tokenOnly,
                connectionLevel,
                accountId: readAccountHeader(req.headers?.[connection_level_decorator_1.ACCOUNT_HEADER], req.headersDistinct?.[connection_level_decorator_1.ACCOUNT_HEADER]),
                resource: null,
            });
        }
        catch (err) {
            if (err !== null && typeof err === 'object')
                writeErrorHeaders(res, err);
            throw err;
        }
        res.setHeader('X-RateLimit-Limit', String(ctx.rateLimit.limit));
        res.setHeader('X-RateLimit-Remaining', String(ctx.rateLimit.remaining));
        req.user = ctx.user;
        req.oauth = ctx.oauth;
        if (!connectionLevel) {
            req.accountId = ctx.accountId;
            req.accountRole = ctx.accountRole;
            req.monthAnchorDay = ctx.monthAnchorDay ?? null;
        }
        return true;
    }
};
exports.PublicApiAuthGuard = PublicApiAuthGuard;
exports.PublicApiAuthGuard = PublicApiAuthGuard = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService,
        prisma_service_1.PrismaService,
        cache_service_1.CacheService,
        public_api_rate_limit_service_1.PublicApiRateLimitService,
        core_1.Reflector])
], PublicApiAuthGuard);
function writeErrorHeaders(res, err) {
    if (err.rateLimit) {
        res.setHeader('X-RateLimit-Limit', String(err.rateLimit.limit));
        res.setHeader('X-RateLimit-Remaining', String(err.rateLimit.remaining));
    }
    if (err.retryAfterSec !== undefined)
        res.setHeader('Retry-After', String(err.retryAfterSec));
    if (err.wwwAuthenticate)
        res.setHeader('WWW-Authenticate', err.wwwAuthenticate);
}
function readAccountHeader(raw, distinct) {
    if (Array.isArray(raw) || (distinct?.length ?? 0) > 1)
        return REPEATED_ACCOUNT_HEADER;
    return raw ?? null;
}
function readBearer(header) {
    if (typeof header !== 'string')
        return null;
    const m = /^Bearer[ ]+([^\s]+)\s*$/i.exec(header);
    return m ? m[1] : null;
}
//# sourceMappingURL=public-api-auth.guard.js.map