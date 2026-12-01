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
var EncryptionService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.EncryptionService = exports.recoveryRateLimitKey = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const bcrypt = require("bcrypt");
const RECOVERY_RATE_LIMIT_MAX_ATTEMPTS = 5;
const RECOVERY_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const recoveryRateLimitKey = (email) => `enc:recovery:${email}`;
exports.recoveryRateLimitKey = recoveryRateLimitKey;
let EncryptionService = EncryptionService_1 = class EncryptionService {
    constructor(prisma, cache) {
        this.prisma = prisma;
        this.cache = cache;
        this.logger = new common_1.Logger(EncryptionService_1.name);
    }
    async assertAccountAccess(accountId, userId, requiredRole) {
        const member = await this.prisma.accountMember.findUnique({
            where: { accountId_userId: { accountId, userId } },
            select: { role: true },
        });
        if (!member)
            throw new common_1.ForbiddenException('Not a member of this account');
        if (requiredRole === 'owner' && member.role !== 'owner') {
            throw new common_1.ForbiddenException('Only the account owner can do this');
        }
    }
    async checkRecoveryRateLimit(email) {
        const tooManyAttempts = () => new common_1.HttpException('Too many recovery attempts. Please try again later.', common_1.HttpStatus.TOO_MANY_REQUESTS);
        let totalHits;
        try {
            totalHits = await this.cache.incrementWindow((0, exports.recoveryRateLimitKey)(email), RECOVERY_RATE_LIMIT_WINDOW_MS);
        }
        catch (err) {
            this.logger.error(`recovery rate limit check failed for ${email}: ${err.message}`);
            throw tooManyAttempts();
        }
        if (totalHits > RECOVERY_RATE_LIMIT_MAX_ATTEMPTS) {
            throw tooManyAttempts();
        }
    }
    async setupEncryption(userId, dto) {
        return this.prisma.userEncryptionProfile.upsert({
            where: { userId },
            create: {
                userId,
                pbkdf2Salt: dto.pbkdf2Salt,
                publicKeyX25519: dto.publicKeyX25519,
                publicKeyEd25519: dto.publicKeyEd25519,
                wrappedPrivateKeyX25519: dto.wrappedPrivateKeyX25519,
                wrappedPrivateKeyEd25519: dto.wrappedPrivateKeyEd25519,
            },
            update: {
                pbkdf2Salt: dto.pbkdf2Salt,
                publicKeyX25519: dto.publicKeyX25519,
                publicKeyEd25519: dto.publicKeyEd25519,
                wrappedPrivateKeyX25519: dto.wrappedPrivateKeyX25519,
                wrappedPrivateKeyEd25519: dto.wrappedPrivateKeyEd25519,
                keyVersion: { increment: 1 },
            },
        });
    }
    async getProfile(userId) {
        const profile = await this.prisma.userEncryptionProfile.findUnique({
            where: { userId },
        });
        if (!profile) {
            throw new common_1.NotFoundException('Encryption profile not found');
        }
        return {
            id: profile.id,
            pbkdf2Salt: profile.pbkdf2Salt,
            publicKeyX25519: profile.publicKeyX25519,
            publicKeyEd25519: profile.publicKeyEd25519,
            wrappedPrivateKeyX25519: profile.wrappedPrivateKeyX25519,
            wrappedPrivateKeyEd25519: profile.wrappedPrivateKeyEd25519,
            keyVersion: profile.keyVersion,
            recoveryConfigured: !!profile.recoveryKeyHash,
        };
    }
    async enableAccountEncryption(accountId, userId, dto) {
        const account = await this.prisma.account.findUnique({
            where: { id: accountId },
        });
        if (!account) {
            throw new common_1.NotFoundException('Account not found');
        }
        return this.prisma.$transaction(async (tx) => {
            const updatedAccount = await tx.account.update({
                where: { id: accountId },
                data: {
                    encryptionEnabled: true,
                    encryptionTier: dto.tier,
                },
            });
            await tx.accountEncryptionKey.upsert({
                where: { accountId_userId: { accountId, userId } },
                create: {
                    accountId,
                    userId,
                    wrappedAccountKey: dto.wrappedAccountKey,
                    wrappedBy: userId,
                    wrappingMethod: 'master_key',
                },
                update: {
                    wrappedAccountKey: dto.wrappedAccountKey,
                    wrappedBy: userId,
                    wrappingMethod: 'master_key',
                },
            });
            if (dto.tier >= 2) {
                await tx.inboundMailAddress.updateMany({
                    where: { targetAccountId: accountId, disabledAt: null },
                    data: { disabledAt: new Date() },
                });
                await tx.inboundReceipt.deleteMany({
                    where: { accountId, status: { notIn: ['confirmed', 'dismissed'] } },
                });
            }
            return updatedAccount;
        });
    }
    async getAccountKey(accountId, userId) {
        const key = await this.prisma.accountEncryptionKey.findUnique({
            where: { accountId_userId: { accountId, userId } },
        });
        if (!key) {
            throw new common_1.NotFoundException('Account encryption key not found for this user');
        }
        return key;
    }
    async getAccountEncryptionStatus(accountId) {
        const account = await this.prisma.account.findUnique({
            where: { id: accountId },
            select: {
                id: true,
                encryptionEnabled: true,
                encryptionTier: true,
                keyRotationNeeded: true,
            },
        });
        if (!account) {
            throw new common_1.NotFoundException('Account not found');
        }
        let keyVersion = 0;
        if (account.encryptionEnabled) {
            const latestKey = await this.prisma.accountEncryptionKey.findFirst({
                where: { accountId },
                orderBy: { keyVersion: 'desc' },
                select: { keyVersion: true },
            });
            keyVersion = latestKey?.keyVersion ?? 0;
        }
        return {
            encryptionEnabled: account.encryptionEnabled,
            encryptionTier: account.encryptionTier,
            keyVersion,
            keyRotationNeeded: account.keyRotationNeeded,
        };
    }
    async grantKey(accountId, userId, dto) {
        const account = await this.prisma.account.findUnique({
            where: { id: accountId },
        });
        if (!account) {
            throw new common_1.NotFoundException('Account not found');
        }
        if (!account.encryptionEnabled) {
            throw new common_1.BadRequestException('Encryption is not enabled for this account');
        }
        const membership = await this.prisma.accountMember.findUnique({
            where: { accountId_userId: { accountId, userId: dto.targetUserId } },
        });
        if (!membership) {
            throw new common_1.BadRequestException('Target user is not a member of this account');
        }
        const existingKey = await this.prisma.accountEncryptionKey.findUnique({
            where: { accountId_userId: { accountId, userId: dto.targetUserId } },
        });
        if (existingKey) {
            throw new common_1.ConflictException('Encryption key already exists for this user');
        }
        const latestKey = await this.prisma.accountEncryptionKey.findFirst({
            where: { accountId },
            orderBy: { keyVersion: 'desc' },
            select: { keyVersion: true },
        });
        return this.prisma.accountEncryptionKey.create({
            data: {
                accountId,
                userId: dto.targetUserId,
                wrappedAccountKey: dto.wrappedAccountKey,
                wrappedBy: userId,
                wrappingMethod: dto.wrappingMethod,
                keyVersion: latestKey?.keyVersion ?? 1,
            },
        });
    }
    async getPendingGrants(accountId) {
        const account = await this.prisma.account.findUnique({
            where: { id: accountId },
        });
        if (!account) {
            throw new common_1.NotFoundException('Account not found');
        }
        if (!account.encryptionEnabled) {
            throw new common_1.BadRequestException('Encryption is not enabled for this account');
        }
        const members = await this.prisma.accountMember.findMany({
            where: { accountId },
            include: {
                user: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        encryptionProfile: {
                            select: {
                                publicKeyX25519: true,
                            },
                        },
                    },
                },
            },
        });
        const existingKeys = await this.prisma.accountEncryptionKey.findMany({
            where: { accountId },
            select: { userId: true },
        });
        const usersWithKeys = new Set(existingKeys.map((k) => k.userId));
        return members
            .filter((m) => !usersWithKeys.has(m.userId))
            .map((m) => ({
            userId: m.user.id,
            name: m.user.name,
            email: m.user.email,
            role: m.role,
            publicKeyX25519: m.user.encryptionProfile?.publicKeyX25519 ?? null,
            hasEncryptionProfile: !!m.user.encryptionProfile,
        }));
    }
    async rotateAccountKey(accountId, userId, dto) {
        const account = await this.prisma.account.findUnique({
            where: { id: accountId },
        });
        if (!account) {
            throw new common_1.NotFoundException('Account not found');
        }
        if (!account.encryptionEnabled) {
            throw new common_1.BadRequestException('Encryption is not enabled for this account');
        }
        const latestKey = await this.prisma.accountEncryptionKey.findFirst({
            where: { accountId },
            orderBy: { keyVersion: 'desc' },
            select: { keyVersion: true },
        });
        const newKeyVersion = (latestKey?.keyVersion ?? 0) + 1;
        return this.prisma.$transaction(async (tx) => {
            for (const entry of dto.wrappedKeys) {
                await tx.accountEncryptionKey.upsert({
                    where: { accountId_userId: { accountId, userId: entry.userId } },
                    update: {
                        wrappedAccountKey: entry.wrappedAccountKey,
                        wrappedBy: userId,
                        keyVersion: newKeyVersion,
                    },
                    create: {
                        accountId,
                        userId: entry.userId,
                        wrappedAccountKey: entry.wrappedAccountKey,
                        wrappedBy: userId,
                        wrappingMethod: 'public_key',
                        keyVersion: newKeyVersion,
                    },
                });
            }
            await tx.account.update({
                where: { id: accountId },
                data: { keyRotationNeeded: false },
            });
            return { keyVersion: newKeyVersion };
        });
    }
    async getMemberPublicKeys(accountId) {
        const account = await this.prisma.account.findUnique({
            where: { id: accountId },
        });
        if (!account) {
            throw new common_1.NotFoundException('Account not found');
        }
        const members = await this.prisma.accountMember.findMany({
            where: { accountId },
            include: {
                user: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        encryptionProfile: {
                            select: {
                                publicKeyX25519: true,
                            },
                        },
                    },
                },
            },
        });
        return members
            .filter((m) => !!m.user.encryptionProfile)
            .map((m) => ({
            userId: m.user.id,
            name: m.user.name,
            email: m.user.email,
            publicKeyX25519: m.user.encryptionProfile.publicKeyX25519,
        }));
    }
    async setupRecovery(userId, dto) {
        const profile = await this.prisma.userEncryptionProfile.findUnique({
            where: { userId },
        });
        if (!profile) {
            throw new common_1.NotFoundException('Encryption profile not found');
        }
        const recoveryKeyHash = await bcrypt.hash(dto.recoveryKeyPlaintext, 12);
        return this.prisma.userEncryptionProfile.update({
            where: { userId },
            data: {
                recoveryKeyHash,
                wrappedMasterKeyByRecovery: dto.wrappedMasterKeyByRecovery,
            },
        });
    }
    async resetProfile(userId) {
        const profile = await this.prisma.userEncryptionProfile.findUnique({
            where: { userId },
        });
        if (!profile) {
            return { deleted: false };
        }
        await this.prisma.userEncryptionProfile.delete({
            where: { userId },
        });
        return { deleted: true };
    }
    async recover(dto) {
        await this.checkRecoveryRateLimit(dto.email);
        const user = await this.prisma.user.findUnique({
            where: { email: dto.email },
            select: { id: true },
        });
        if (!user) {
            throw new common_1.NotFoundException('User not found');
        }
        const profile = await this.prisma.userEncryptionProfile.findUnique({
            where: { userId: user.id },
        });
        if (!profile) {
            throw new common_1.NotFoundException('Encryption profile not found');
        }
        if (!profile.recoveryKeyHash || !profile.wrappedMasterKeyByRecovery) {
            throw new common_1.BadRequestException('Recovery has not been set up for this account');
        }
        const isValid = await bcrypt.compare(dto.recoveryKey, profile.recoveryKeyHash);
        if (!isValid) {
            throw new common_1.BadRequestException('Invalid recovery key');
        }
        return {
            pbkdf2Salt: profile.pbkdf2Salt,
            publicKeyX25519: profile.publicKeyX25519,
            publicKeyEd25519: profile.publicKeyEd25519,
            wrappedPrivateKeyX25519: profile.wrappedPrivateKeyX25519,
            wrappedPrivateKeyEd25519: profile.wrappedPrivateKeyEd25519,
            wrappedMasterKeyByRecovery: profile.wrappedMasterKeyByRecovery,
            keyVersion: profile.keyVersion,
        };
    }
};
exports.EncryptionService = EncryptionService;
exports.EncryptionService = EncryptionService = EncryptionService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService])
], EncryptionService);
//# sourceMappingURL=encryption.service.js.map