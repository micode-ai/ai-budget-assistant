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
var OAuthTokenCleanupCron_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.OAuthTokenCleanupCron = exports.UNUSED_DCR_CLIENT_DAYS = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const prisma_service_1 = require("../../database/prisma.service");
const paginate_1 = require("../../common/utils/paginate");
const BATCH_SIZE = 500;
const DAY_MS = 24 * 60 * 60 * 1000;
exports.UNUSED_DCR_CLIENT_DAYS = 30;
let OAuthTokenCleanupCron = OAuthTokenCleanupCron_1 = class OAuthTokenCleanupCron {
    constructor(prisma) {
        this.prisma = prisma;
        this.logger = new common_1.Logger(OAuthTokenCleanupCron_1.name);
    }
    async handleCleanup() {
        const cutoff = new Date(Date.now() - DAY_MS);
        const expired = await this.purge({ expiresAt: { lt: cutoff } });
        const revoked = await this.purge({ grant: { revokedAt: { not: null } } });
        const orphaned = await this.revokeAccountlessGrants();
        const unusedClients = await this.softDeleteUnusedDcrClients();
        this.logger.log(`OAuth token cleanup: ${expired} expired, ${revoked} of revoked grants deleted, ${orphaned} account-less grants revoked, ` +
            `${unusedClients} unused registered MCP clients removed`);
    }
    async purge(where) {
        let total = 0;
        const pages = (0, paginate_1.paginateById)(() => this.prisma.oAuthToken.findMany({
            where,
            select: { id: true },
            orderBy: { id: 'asc' },
            take: BATCH_SIZE,
        }), BATCH_SIZE);
        for await (const page of pages) {
            const r = await this.prisma.oAuthToken.deleteMany({ where: { id: { in: page.map((t) => t.id) } } });
            total += r.count;
        }
        return total;
    }
    async revokeAccountlessGrants() {
        let total = 0;
        const pages = (0, paginate_1.paginateById)(() => this.prisma.oAuthGrant.findMany({
            where: { revokedAt: null, accounts: { none: { account: { isActive: true } } } },
            select: { id: true },
            orderBy: { id: 'asc' },
            take: BATCH_SIZE,
        }), BATCH_SIZE);
        for await (const page of pages) {
            const grantId = { in: page.map((g) => g.id) };
            await this.prisma.oAuthToken.deleteMany({ where: { grantId } });
            const r = await this.prisma.oAuthGrant.updateMany({
                where: { id: grantId, revokedAt: null },
                data: { revokedAt: new Date(), revokedBy: 'user' },
            });
            total += r.count;
        }
        return total;
    }
    async softDeleteUnusedDcrClients() {
        const cutoff = new Date(Date.now() - exports.UNUSED_DCR_CLIENT_DAYS * DAY_MS);
        const stale = {
            source: 'mcp_dcr',
            deletedAt: null,
            grants: { none: { OR: [{ revokedAt: null }, { revokedAt: { gte: cutoff } }] } },
        };
        let total = 0;
        const pages = (0, paginate_1.paginateById)(() => this.prisma.oAuthClient.findMany({
            where: { ...stale, createdAt: { lt: cutoff } },
            select: { id: true },
            orderBy: { id: 'asc' },
            take: BATCH_SIZE,
        }), BATCH_SIZE);
        for await (const page of pages) {
            const r = await this.prisma.oAuthClient.updateMany({
                where: { id: { in: page.map((c) => c.id) }, ...stale },
                data: { deletedAt: new Date() },
            });
            total += r.count;
        }
        return total;
    }
};
exports.OAuthTokenCleanupCron = OAuthTokenCleanupCron;
__decorate([
    (0, schedule_1.Cron)('30 3 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], OAuthTokenCleanupCron.prototype, "handleCleanup", null);
exports.OAuthTokenCleanupCron = OAuthTokenCleanupCron = OAuthTokenCleanupCron_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], OAuthTokenCleanupCron);
//# sourceMappingURL=oauth-token-cleanup.cron.js.map