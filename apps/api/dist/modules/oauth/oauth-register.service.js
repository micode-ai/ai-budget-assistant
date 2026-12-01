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
var OAuthRegisterService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.OAuthRegisterService = exports.DCR_GLOBAL_KEY = exports.DCR_REGISTRATIONS_GLOBAL_PER_HOUR = exports.DCR_RATE_WINDOW_MS = exports.DCR_REGISTRATIONS_PER_HOUR = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const oauth_crypto_util_1 = require("./oauth-crypto.util");
const ip_bucket_util_1 = require("./ip-bucket.util");
const register_dto_1 = require("./dto/register.dto");
exports.DCR_REGISTRATIONS_PER_HOUR = 10;
exports.DCR_RATE_WINDOW_MS = 60 * 60 * 1000;
exports.DCR_REGISTRATIONS_GLOBAL_PER_HOUR = 300;
exports.DCR_GLOBAL_KEY = 'oauth:dcr:all';
function tooMany() {
    return new common_1.HttpException({ error: 'slow_down', error_description: 'too many client registrations, retry later' }, common_1.HttpStatus.TOO_MANY_REQUESTS);
}
let OAuthRegisterService = OAuthRegisterService_1 = class OAuthRegisterService {
    constructor(prisma, cache) {
        this.prisma = prisma;
        this.cache = cache;
        this.logger = new common_1.Logger(OAuthRegisterService_1.name);
    }
    async register(body, ip) {
        await this.countWindow(`oauth:dcr:${(0, ip_bucket_util_1.ipBucket)(ip)}`, exports.DCR_REGISTRATIONS_PER_HOUR);
        const req = (0, register_dto_1.parseRegistrationRequest)(body);
        await this.countWindow(exports.DCR_GLOBAL_KEY, exports.DCR_REGISTRATIONS_GLOBAL_PER_HOUR);
        const client = await this.prisma.oAuthClient.create({
            data: {
                clientId: (0, oauth_crypto_util_1.generateClientId)(),
                secretHash: null,
                isConfidential: false,
                ownerUserId: null,
                source: 'mcp_dcr',
                isVerified: false,
                name: req.clientName,
                description: null,
                logoUrl: req.logoUri,
                homepageUrl: req.clientUri,
                privacyPolicyUrl: null,
                redirectUris: req.redirectUris,
            },
        });
        this.logger.log(`registered MCP client ${client.clientId}`);
        return {
            client_id: client.clientId,
            client_id_issued_at: Math.floor(client.createdAt.getTime() / 1000),
            client_name: client.name,
            ...(req.clientUri ? { client_uri: req.clientUri } : {}),
            ...(req.logoUri ? { logo_uri: req.logoUri } : {}),
            redirect_uris: req.redirectUris,
            grant_types: req.grantTypes,
            response_types: ['code'],
            token_endpoint_auth_method: 'none',
            scope: req.scopes.join(' '),
        };
    }
    async countWindow(key, max) {
        let hits;
        try {
            hits = await this.cache.incrementWindow(key, exports.DCR_RATE_WINDOW_MS);
        }
        catch (e) {
            this.logger.warn(`registration rate-limit counter failed: ${e.message}`);
            throw tooMany();
        }
        if (hits > max)
            throw tooMany();
    }
};
exports.OAuthRegisterService = OAuthRegisterService;
exports.OAuthRegisterService = OAuthRegisterService = OAuthRegisterService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService])
], OAuthRegisterService);
//# sourceMappingURL=oauth-register.service.js.map