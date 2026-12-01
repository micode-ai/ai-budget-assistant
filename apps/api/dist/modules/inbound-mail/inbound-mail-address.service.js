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
var InboundMailAddressService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.InboundMailAddressService = exports.tokenCapKeys = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const inbound_mail_config_1 = require("./inbound-mail.config");
const inbound_mail_util_1 = require("./inbound-mail.util");
const E2EE_UNSUPPORTED = {
    statusCode: 400,
    error: 'Bad Request',
    message: 'E-mail receipts are not available for end-to-end encrypted (tier 2) accounts',
    code: 'E2EE_UNSUPPORTED',
};
const tokenCapKeys = (token) => ({
    hourly: `inmail:tok:${token}:h`,
    daily: `inmail:tok:${token}:d`,
});
exports.tokenCapKeys = tokenCapKeys;
let InboundMailAddressService = InboundMailAddressService_1 = class InboundMailAddressService {
    constructor(prisma, cache, config) {
        this.prisma = prisma;
        this.cache = cache;
        this.config = config;
        this.logger = new common_1.Logger(InboundMailAddressService_1.name);
    }
    async get(userId) {
        const row = await this.prisma.inboundMailAddress.findUnique({ where: { userId } });
        if (!row || row.disabledAt)
            return null;
        return this.toResponse(row, userId);
    }
    async create(accountId, userId) {
        await this.assertTargetAllowed(accountId, userId);
        const existing = await this.prisma.inboundMailAddress.findUnique({ where: { userId } });
        if (existing && !existing.disabledAt)
            return this.toResponse(existing, userId);
        const row = existing
            ? await this.prisma.inboundMailAddress.update({
                where: { userId },
                data: { token: await this.freshToken(), targetAccountId: accountId, disabledAt: null, rotatedAt: new Date() },
            })
            : await this.createWithFreshToken(userId, accountId);
        return this.toResponse(row, userId);
    }
    async setTarget(userId, targetAccountId) {
        const existing = await this.requireActive(userId);
        await this.assertTargetAllowed(targetAccountId, userId);
        const row = await this.prisma.inboundMailAddress.update({
            where: { userId: existing.userId },
            data: { targetAccountId },
        });
        return this.toResponse(row, userId);
    }
    async rotate(userId) {
        await this.requireActive(userId);
        const row = await this.prisma.inboundMailAddress.update({
            where: { userId },
            data: { token: await this.freshToken(), rotatedAt: new Date() },
        });
        return this.toResponse(row, userId);
    }
    async disable(userId) {
        await this.prisma.inboundMailAddress.updateMany({
            where: { userId, disabledAt: null },
            data: { disabledAt: new Date() },
        });
    }
    async checkRcpt(token, remoteIp) {
        if (!(0, inbound_mail_config_1.isInboundMailEnabled)(this.config))
            return 'unknown';
        try {
            const penalty = await this.cache.peekWindow(`inmail:penalty:${remoteIp}`);
            if (penalty > 0)
                return 'unknown';
            const active = inbound_mail_config_1.INBOUND_TOKEN_PATTERN.test(token) ? await this.resolveActive(token) : null;
            if (!active) {
                await this.recordBadRcpt(remoteIp);
                return 'unknown';
            }
            const keys = (0, exports.tokenCapKeys)(active.token);
            const [hourly, daily] = await Promise.all([this.cache.peekWindow(keys.hourly), this.cache.peekWindow(keys.daily)]);
            if (hourly >= inbound_mail_config_1.TOKEN_HOURLY_MAX || daily >= inbound_mail_config_1.TOKEN_DAILY_MAX)
                return 'limited';
            return 'accept';
        }
        catch (err) {
            this.logger.error(`rcpt check failed (token ${(0, inbound_mail_util_1.tokenLogId)(token)}): ${err.message}`);
            throw new common_1.ServiceUnavailableException();
        }
    }
    async resolveActive(token) {
        const row = await this.prisma.inboundMailAddress.findUnique({
            where: { token },
            include: { targetAccount: { select: { encryptionTier: true } } },
        });
        if (!row || row.disabledAt)
            return null;
        const tier = row.targetAccount?.encryptionTier ?? 0;
        if (tier >= 2)
            return null;
        const membership = await this.prisma.accountMember.findUnique({
            where: { accountId_userId: { accountId: row.targetAccountId, userId: row.userId } },
            select: { role: true },
        });
        if (!membership || (membership.role !== 'owner' && membership.role !== 'editor'))
            return null;
        return { id: row.id, userId: row.userId, token: row.token, targetAccountId: row.targetAccountId, accountTier: tier };
    }
    async recordBadRcpt(remoteIp) {
        const hits = await this.cache.incrementWindow(`inmail:badrcpt:${remoteIp}`, inbound_mail_config_1.BAD_RCPT_WINDOW_MS);
        if (hits > inbound_mail_config_1.BAD_RCPT_MAX) {
            await this.cache.incrementWindow(`inmail:penalty:${remoteIp}`, inbound_mail_config_1.PENALTY_WINDOW_MS);
        }
    }
    async requireActive(userId) {
        const row = await this.prisma.inboundMailAddress.findUnique({ where: { userId } });
        if (!row || row.disabledAt)
            throw new common_1.NotFoundException('No e-mail receipts address');
        return row;
    }
    async assertTargetAllowed(accountId, userId) {
        const membership = await this.prisma.accountMember.findUnique({
            where: { accountId_userId: { accountId, userId } },
            select: { role: true, account: { select: { encryptionTier: true } } },
        });
        if (!membership)
            throw new common_1.NotFoundException('Account not found');
        if (membership.role !== 'owner' && membership.role !== 'editor') {
            throw new common_1.ForbiddenException('Viewers cannot receive e-mail receipts into this account');
        }
        if ((membership.account?.encryptionTier ?? 0) >= 2)
            throw new common_1.BadRequestException(E2EE_UNSUPPORTED);
    }
    async freshToken() {
        for (let i = 0; i < 5; i++) {
            const token = (0, inbound_mail_util_1.generateInboundToken)();
            const clash = await this.prisma.inboundMailAddress.findUnique({ where: { token }, select: { id: true } });
            if (!clash)
                return token;
        }
        throw new common_1.ServiceUnavailableException('Could not allocate an address');
    }
    async createWithFreshToken(userId, targetAccountId) {
        for (let i = 0; i < 3; i++) {
            try {
                return await this.prisma.inboundMailAddress.create({
                    data: { userId, targetAccountId, token: (0, inbound_mail_util_1.generateInboundToken)() },
                });
            }
            catch (err) {
                const code = err.code;
                if (code === 'P2002') {
                    const raced = await this.prisma.inboundMailAddress.findUnique({ where: { userId } });
                    if (raced)
                        return raced;
                    continue;
                }
                throw err;
            }
        }
        throw new common_1.ServiceUnavailableException('Could not allocate an address');
    }
    async toResponse(row, userId) {
        const verification = await this.prisma.inboundReceipt.findFirst({
            where: {
                userId,
                kind: 'forwarding_verification',
                verificationCode: { not: null },
                createdAt: { gt: new Date(Date.now() - inbound_mail_config_1.VERIFICATION_RETENTION_MS) },
            },
            orderBy: { createdAt: 'desc' },
            select: { verificationCode: true, createdAt: true },
        });
        const response = {
            address: `${row.token}@${(0, inbound_mail_config_1.getInboundMailDomain)(this.config)}`,
            targetAccountId: row.targetAccountId,
            enabled: true,
        };
        if (verification?.verificationCode) {
            response.pendingVerification = {
                code: verification.verificationCode,
                receivedAt: verification.createdAt.toISOString(),
            };
        }
        return response;
    }
};
exports.InboundMailAddressService = InboundMailAddressService;
exports.InboundMailAddressService = InboundMailAddressService = InboundMailAddressService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService,
        config_1.ConfigService])
], InboundMailAddressService);
//# sourceMappingURL=inbound-mail-address.service.js.map