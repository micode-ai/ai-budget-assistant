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
exports.OAuthClientsService = exports.MAX_APPS_PER_DEVELOPER = void 0;
exports.toDeveloperAppView = toDeveloperAppView;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const oauth_crypto_util_1 = require("./oauth-crypto.util");
const developer_app_dto_1 = require("./dto/developer-app.dto");
const redirect_uri_util_1 = require("./redirect-uri.util");
exports.MAX_APPS_PER_DEVELOPER = 10;
function toDeveloperAppView(c) {
    return {
        id: c.id,
        clientId: c.clientId,
        name: c.name,
        description: c.description,
        logoUrl: c.logoUrl,
        homepageUrl: c.homepageUrl,
        privacyPolicyUrl: c.privacyPolicyUrl,
        redirectUris: c.redirectUris,
        isConfidential: c.isConfidential,
        status: c.status,
        blockedReason: c.blockedReason,
        isVerified: c.isVerified,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
    };
}
let OAuthClientsService = class OAuthClientsService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    findActiveByClientId(clientId) {
        return this.prisma.oAuthClient.findFirst({ where: { clientId, deletedAt: null } });
    }
    verifySecret(client, secret) {
        if (!client.secretHash || typeof secret !== 'string' || secret.length === 0)
            return false;
        return (0, oauth_crypto_util_1.safeEqual)((0, oauth_crypto_util_1.sha256Hex)(secret), client.secretHash);
    }
    async create(userId, dto) {
        const count = await this.prisma.oAuthClient.count({
            where: { ownerUserId: userId, deletedAt: null },
        });
        if (count >= exports.MAX_APPS_PER_DEVELOPER)
            throw new common_1.BadRequestException('app_limit_reached');
        const isConfidential = dto.isConfidential ?? true;
        const clientSecret = isConfidential ? (0, oauth_crypto_util_1.generateToken)('aba_cs_') : undefined;
        const created = await this.prisma.oAuthClient.create({
            data: {
                clientId: (0, oauth_crypto_util_1.generateClientId)(),
                secretHash: clientSecret ? (0, oauth_crypto_util_1.sha256Hex)(clientSecret) : null,
                isConfidential,
                ownerUserId: userId,
                name: dto.name,
                description: dto.description ?? null,
                logoUrl: dto.logoUrl ?? null,
                homepageUrl: dto.homepageUrl,
                privacyPolicyUrl: dto.privacyPolicyUrl ?? null,
                redirectUris: dto.redirectUris,
            },
        });
        return { app: toDeveloperAppView(created), ...(clientSecret ? { clientSecret } : {}) };
    }
    async listForOwner(userId) {
        const clients = await this.prisma.oAuthClient.findMany({
            where: { ownerUserId: userId, deletedAt: null, source: 'manual' },
            orderBy: { createdAt: 'desc' },
            include: { grants: { where: { revokedAt: null }, select: { lastUsedAt: true } } },
        });
        return clients.map((c) => {
            const { grants, ...client } = c;
            let last = null;
            for (const g of grants) {
                if (g.lastUsedAt && (!last || g.lastUsedAt > last))
                    last = g.lastUsedAt;
            }
            return { ...toDeveloperAppView(client), connectedUsers: grants.length, lastUsedAt: last };
        });
    }
    async update(userId, id, dto) {
        const existing = await this.getOwned(userId, id);
        if (dto.redirectUris !== undefined && (0, redirect_uri_util_1.firstRejectedNewRedirectUri)(dto.redirectUris, existing.redirectUris) !== null) {
            throw new common_1.BadRequestException([`redirectUris: ${developer_app_dto_1.REDIRECT_URI_MESSAGE}`]);
        }
        const updated = await this.prisma.oAuthClient.update({
            where: { id },
            data: {
                ...(dto.name !== undefined && { name: dto.name }),
                ...(dto.description !== undefined && { description: dto.description }),
                ...(dto.logoUrl !== undefined && { logoUrl: dto.logoUrl }),
                ...(dto.homepageUrl !== undefined && { homepageUrl: dto.homepageUrl }),
                ...(dto.privacyPolicyUrl !== undefined && { privacyPolicyUrl: dto.privacyPolicyUrl }),
                ...(dto.redirectUris !== undefined && { redirectUris: dto.redirectUris }),
            },
        });
        return { app: toDeveloperAppView(updated) };
    }
    async rotateSecret(userId, id) {
        const client = await this.getOwned(userId, id);
        if (!client.isConfidential)
            throw new common_1.BadRequestException('public_client_has_no_secret');
        const clientSecret = (0, oauth_crypto_util_1.generateToken)('aba_cs_');
        await this.prisma.oAuthClient.update({
            where: { id },
            data: { secretHash: (0, oauth_crypto_util_1.sha256Hex)(clientSecret) },
        });
        return { clientSecret };
    }
    async remove(userId, id) {
        await this.getOwned(userId, id);
        const now = new Date();
        await this.prisma.$transaction([
            this.prisma.oAuthToken.deleteMany({ where: { grant: { clientId: id } } }),
            this.prisma.oAuthGrant.updateMany({
                where: { clientId: id, revokedAt: null },
                data: { revokedAt: now, revokedBy: 'client_deleted' },
            }),
            this.prisma.oAuthClient.update({ where: { id }, data: { deletedAt: now } }),
        ]);
    }
    async getOwned(userId, id) {
        const client = await this.prisma.oAuthClient.findFirst({
            where: { id, ownerUserId: userId, deletedAt: null, source: 'manual' },
        });
        if (!client)
            throw new common_1.NotFoundException('App not found');
        return client;
    }
};
exports.OAuthClientsService = OAuthClientsService;
exports.OAuthClientsService = OAuthClientsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], OAuthClientsService);
//# sourceMappingURL=oauth-clients.service.js.map