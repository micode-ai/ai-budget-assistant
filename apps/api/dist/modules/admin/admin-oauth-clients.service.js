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
exports.AdminOAuthClientsService = exports.ADMIN_OAUTH_CLIENTS_MAX_LIMIT = exports.ADMIN_OAUTH_CLIENTS_DEFAULT_LIMIT = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const MAX_LIMIT = 100_000;
const MAX_REASON = 300;
const SOURCES = ['manual', 'mcp_dcr'];
exports.ADMIN_OAUTH_CLIENTS_DEFAULT_LIMIT = 50;
exports.ADMIN_OAUTH_CLIENTS_MAX_LIMIT = 200;
function positiveInt(raw, name, fallback, max) {
    if (raw === undefined || raw === '')
        return fallback;
    const n = typeof raw === 'number' ? raw : /^\d+$/.test(raw) ? Number(raw) : NaN;
    if (!Number.isSafeInteger(n) || n < 1 || (max !== undefined && n > max)) {
        throw new common_1.BadRequestException(max === undefined ? `${name} must be a positive integer` : `${name} must be an integer between 1 and ${max}`);
    }
    return n;
}
let AdminOAuthClientsService = class AdminOAuthClientsService {
    constructor(prisma, cache) {
        this.prisma = prisma;
        this.cache = cache;
    }
    async list(source, page, limit) {
        if (source !== undefined && !SOURCES.includes(source)) {
            throw new common_1.BadRequestException('source must be manual or mcp_dcr');
        }
        const pageNo = positiveInt(page, 'page', 1);
        const take = positiveInt(limit, 'limit', exports.ADMIN_OAUTH_CLIENTS_DEFAULT_LIMIT, exports.ADMIN_OAUTH_CLIENTS_MAX_LIMIT);
        const where = source ? { source: source } : {};
        const [total, rows] = await Promise.all([
            this.prisma.oAuthClient.count({ where }),
            this.prisma.oAuthClient.findMany({
                where,
                orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
                skip: (pageNo - 1) * take,
                take,
                include: { owner: { select: { id: true, name: true, email: true } } },
            }),
        ]);
        const ids = rows.map((r) => r.id);
        const grants = ids.length
            ? await this.prisma.oAuthGrant.groupBy({
                by: ['clientId'],
                where: { clientId: { in: ids }, revokedAt: null },
                _count: { _all: true },
            })
            : [];
        const grantCount = new Map(grants.map((g) => [g.clientId, g._count._all]));
        const items = await Promise.all(rows.map(async (r) => ({
            id: r.id,
            name: r.name,
            homepageUrl: r.homepageUrl,
            source: r.source,
            ownerId: r.owner?.id ?? null,
            ownerName: r.owner?.name ?? null,
            ownerEmail: r.owner?.email ?? null,
            createdAt: r.createdAt.toISOString(),
            activeGrants: grantCount.get(r.id) ?? 0,
            requestsLastMinute: await this.cache.peekWindow(`pa:c:${r.id}`).catch(() => 0),
            status: r.status,
            blockedReason: r.blockedReason,
            isVerified: r.isVerified,
            rateLimitPerGrant: r.rateLimitPerGrant,
            rateLimitPerClient: r.rateLimitPerClient,
            isDeleted: r.deletedAt !== null,
        })));
        return { items, total, page: pageNo, limit: take, totalPages: Math.max(1, Math.ceil(total / take)) };
    }
    async update(id, dto) {
        const client = await this.prisma.oAuthClient.findUnique({ where: { id } });
        if (!client)
            throw new common_1.NotFoundException('API app not found');
        if (client.deletedAt)
            throw new common_1.ConflictException('API app is deleted');
        const data = {};
        if (dto.status !== undefined) {
            if (dto.status !== 'active' && dto.status !== 'blocked') {
                throw new common_1.BadRequestException('status must be active or blocked');
            }
            if (dto.status === 'blocked') {
                const reason = typeof dto.blockedReason === 'string' ? dto.blockedReason.trim() : '';
                if (!reason)
                    throw new common_1.BadRequestException('blockedReason is required when blocking');
                if (reason.length > MAX_REASON) {
                    throw new common_1.BadRequestException(`blockedReason must be at most ${MAX_REASON} characters`);
                }
                data.status = 'blocked';
                data.blockedReason = reason;
            }
            else {
                data.status = 'active';
                data.blockedReason = null;
            }
        }
        if (dto.isVerified !== undefined) {
            if (typeof dto.isVerified !== 'boolean')
                throw new common_1.BadRequestException('isVerified must be boolean');
            data.isVerified = dto.isVerified;
        }
        for (const key of ['rateLimitPerGrant', 'rateLimitPerClient']) {
            const v = dto[key];
            if (v === undefined)
                continue;
            if (v !== null && (!Number.isInteger(v) || v < 1 || v > MAX_LIMIT)) {
                throw new common_1.BadRequestException(`${key} must be an integer between 1 and ${MAX_LIMIT}, or null`);
            }
            data[key] = v;
        }
        if (Object.keys(data).length === 0)
            throw new common_1.BadRequestException('Nothing to update');
        await this.prisma.oAuthClient.update({ where: { id }, data });
        return data;
    }
};
exports.AdminOAuthClientsService = AdminOAuthClientsService;
exports.AdminOAuthClientsService = AdminOAuthClientsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService])
], AdminOAuthClientsService);
//# sourceMappingURL=admin-oauth-clients.service.js.map