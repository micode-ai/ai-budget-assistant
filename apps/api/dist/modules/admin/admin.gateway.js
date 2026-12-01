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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var AdminGateway_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdminGateway = void 0;
const websockets_1 = require("@nestjs/websockets");
const socket_io_1 = require("socket.io");
const common_1 = require("@nestjs/common");
const jwt_1 = require("@nestjs/jwt");
const config_1 = require("@nestjs/config");
const schedule_1 = require("@nestjs/schedule");
const admin_service_1 = require("./admin.service");
const admin_analytics_service_1 = require("./admin-analytics.service");
const prisma_service_1 = require("../../database/prisma.service");
const admin_emails_util_1 = require("./admin-emails.util");
const token_version_util_1 = require("../auth/token-version.util");
const ADMIN_ROOM = 'admin';
let AdminGateway = AdminGateway_1 = class AdminGateway {
    constructor(adminService, adminAnalyticsService, jwtService, configService, prisma) {
        this.adminService = adminService;
        this.adminAnalyticsService = adminAnalyticsService;
        this.jwtService = jwtService;
        this.configService = configService;
        this.prisma = prisma;
        this.logger = new common_1.Logger(AdminGateway_1.name);
    }
    async handleConnection(client) {
        try {
            const token = client.handshake.auth?.token ||
                client.handshake.headers?.authorization?.replace('Bearer ', '');
            if (!token) {
                client.disconnect();
                return;
            }
            const payload = this.jwtService.verify(token, {
                secret: this.configService.get('JWT_SECRET'),
            });
            const user = await this.prisma.user.findUnique({
                where: { id: payload.sub },
                select: { email: true, isActive: true, tokenVersion: true },
            });
            const adminEmails = (0, admin_emails_util_1.parseAdminEmails)(this.configService.get('ADMIN_EMAILS'));
            if (!user || !user.isActive || !(0, token_version_util_1.tokenVersionMatches)(payload, user) || !adminEmails.includes(user.email.toLowerCase())) {
                this.logger.warn(`Unauthorized WebSocket connection attempt (${client.id})`);
                client.disconnect();
                return;
            }
            await client.join(ADMIN_ROOM);
            this.logger.log(`Admin connected (${client.id})`);
        }
        catch {
            client.disconnect();
        }
    }
    handleDisconnect(client) {
        this.logger.log(`Client disconnected: ${client.id}`);
    }
    handleSubscribe(client, _data) {
        client.join(ADMIN_ROOM);
        return { event: 'admin:subscribed', data: { ok: true } };
    }
    async broadcastLiveStats() {
        const room = this.server?.in(ADMIN_ROOM);
        if (!room)
            return;
        try {
            const [health, overview] = await Promise.all([
                this.adminService.getSystemHealth(),
                this.adminAnalyticsService.getAnalyticsOverview(),
            ]);
            room.emit('admin:stats', {
                timestamp: new Date().toISOString(),
                health,
                newUsersToday: overview.newUsersToday,
                activeUsersToday: overview.activeUsersToday,
                mrr: overview.mrr,
            });
        }
        catch (err) {
            this.logger.error('Failed to broadcast live stats', err);
        }
    }
    emitNewUser(data) {
        this.server?.to(ADMIN_ROOM).emit('admin:new-user', data);
    }
    emitAiRequest(data) {
        this.server?.to(ADMIN_ROOM).emit('admin:ai-request', data);
    }
    emitSubscriptionChange(data) {
        this.server?.to(ADMIN_ROOM).emit('admin:subscription-change', data);
    }
    emitError(data) {
        this.server?.to(ADMIN_ROOM).emit('admin:error', data);
    }
    emitSupportMessage(data) {
        this.server?.to(ADMIN_ROOM).emit('admin:support-message', data);
    }
    emitSupportUnread(data) {
        this.server?.to(ADMIN_ROOM).emit('admin:support-unread', data);
    }
};
exports.AdminGateway = AdminGateway;
__decorate([
    (0, websockets_1.WebSocketServer)(),
    __metadata("design:type", socket_io_1.Server)
], AdminGateway.prototype, "server", void 0);
__decorate([
    (0, websockets_1.SubscribeMessage)('admin:subscribe'),
    __param(0, (0, websockets_1.ConnectedSocket)()),
    __param(1, (0, websockets_1.MessageBody)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [socket_io_1.Socket, Object]),
    __metadata("design:returntype", void 0)
], AdminGateway.prototype, "handleSubscribe", null);
__decorate([
    (0, schedule_1.Cron)(schedule_1.CronExpression.EVERY_30_SECONDS),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AdminGateway.prototype, "broadcastLiveStats", null);
exports.AdminGateway = AdminGateway = AdminGateway_1 = __decorate([
    (0, common_1.Injectable)(),
    (0, websockets_1.WebSocketGateway)({
        cors: {
            origin: '*',
            credentials: true,
        },
        namespace: '/admin',
    }),
    __metadata("design:paramtypes", [admin_service_1.AdminService,
        admin_analytics_service_1.AdminAnalyticsService,
        jwt_1.JwtService,
        config_1.ConfigService,
        prisma_service_1.PrismaService])
], AdminGateway);
//# sourceMappingURL=admin.gateway.js.map