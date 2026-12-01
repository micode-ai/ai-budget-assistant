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
var AccountsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AccountsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const oauth_grant_accounts_util_1 = require("../oauth/oauth-grant-accounts.util");
const category_catalog_1 = require("../../common/utils/category-catalog");
const default_categories_1 = require("./default-categories");
let AccountsService = AccountsService_1 = class AccountsService {
    constructor(prisma, cache) {
        this.prisma = prisma;
        this.cache = cache;
        this.logger = new common_1.Logger(AccountsService_1.name);
    }
    async create(userId, dto) {
        if (dto.type === 'trip') {
            if (!dto.tripEndDate) {
                throw new common_1.BadRequestException('tripEndDate is required for trip accounts');
            }
        }
        if (dto.type === 'personal' || dto.type === 'business' || dto.type === 'investment') {
            const existing = await this.prisma.account.findFirst({
                where: { ownerId: userId, type: dto.type, isActive: true },
            });
            if (existing) {
                throw new common_1.ConflictException(`You already have a ${dto.type} account. Only one ${dto.type} account is allowed.`);
            }
        }
        return this.prisma.$transaction(async (tx) => {
            const account = await tx.account.create({
                data: {
                    name: dto.name,
                    type: dto.type,
                    currencyCode: dto.currencyCode || 'USD',
                    ownerId: userId,
                    icon: dto.icon,
                    ...(dto.type === 'trip'
                        ? {
                            tripStartDate: dto.tripStartDate ? new Date(dto.tripStartDate) : new Date(),
                            tripEndDate: new Date(dto.tripEndDate),
                            tripStatus: 'active',
                        }
                        : {}),
                },
            });
            await tx.accountMember.create({
                data: {
                    accountId: account.id,
                    userId,
                    role: 'owner',
                },
            });
            if (dto.type !== 'investment') {
                const user = await tx.user.findUnique({
                    where: { id: userId },
                    select: { language: true },
                });
                await this.seedDefaultCategoriesForAccount(tx, account.id, user?.language ?? 'en');
            }
            return account;
        });
    }
    async seedDefaultCategoriesForAccount(tx, accountId, language) {
        const defaultCategories = (0, default_categories_1.getDefaultCategories)(language);
        await tx.category.createMany({
            data: defaultCategories.map((cat) => ({
                accountId,
                name: cat.name,
                icon: cat.icon,
                color: cat.color,
                type: cat.type ?? 'expense',
                systemKey: (0, category_catalog_1.catalogKeyForName)(cat.name, cat.type ?? 'expense'),
            })),
        });
    }
    async findAllForUser(userId) {
        const memberships = await this.prisma.accountMember.findMany({
            where: {
                userId,
                account: {
                    OR: [
                        { isActive: true },
                        { type: 'trip', tripStatus: 'archived' },
                    ],
                },
            },
            include: {
                account: true,
            },
        });
        return memberships.map((m) => ({
            ...m.account,
            myRole: m.role,
        }));
    }
    async findOne(accountId, userId) {
        const membership = await this.prisma.accountMember.findUnique({
            where: { accountId_userId: { accountId, userId } },
            include: {
                account: {
                    include: {
                        members: {
                            include: {
                                user: { select: { id: true, name: true, email: true } },
                            },
                        },
                    },
                },
            },
        });
        if (!membership) {
            throw new common_1.NotFoundException('Account not found');
        }
        return {
            ...membership.account,
            myRole: membership.role,
        };
    }
    async update(accountId, userId, dto) {
        await this.validateAccess(accountId, userId, 'owner');
        const updated = await this.prisma.account.update({
            where: { id: accountId },
            data: {
                name: dto.name,
                currencyCode: dto.currencyCode,
                icon: dto.icon,
                monthAnchorDay: dto.monthAnchorDay,
            },
        });
        if (dto.monthAnchorDay !== undefined && this.cache) {
            void Promise.all([
                this.cache.delByPrefix(`sts:${accountId}:`),
                this.cache.del(`uc:${accountId}`),
            ]).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'AccountsService.update#bustMonthCaches'));
        }
        return updated;
    }
    async setCategoryFixed(accountId, userId, categoryId, fixed) {
        await this.validateAccess(accountId, userId, 'editor');
        const category = await this.prisma.category.findFirst({
            where: {
                isDeleted: false,
                type: 'expense',
                AND: [
                    { OR: [{ accountId }, { accountId: null }] },
                    { OR: [{ id: categoryId }, { clientId: categoryId }] },
                ],
            },
            select: { id: true, clientId: true },
        });
        if (!category)
            throw new common_1.NotFoundException('Category not found');
        const account = await this.prisma.account.findUnique({
            where: { id: accountId },
            select: { fixedCategoryIds: true },
        });
        const spellings = [...new Set([categoryId, category.id, category.clientId].filter((v) => !!v))];
        const current = account?.fixedCategoryIds ?? [];
        const fixedCategoryIds = fixed
            ? [...current, ...spellings.filter((id) => !current.includes(id))]
            : current.filter((id) => !spellings.includes(id));
        await this.prisma.account.update({ where: { id: accountId }, data: { fixedCategoryIds } });
        return { fixedCategoryIds };
    }
    async remove(accountId, userId) {
        await this.validateAccess(accountId, userId, 'owner');
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { defaultAccountId: true },
        });
        if (user?.defaultAccountId === accountId) {
            throw new common_1.BadRequestException('Cannot delete your default account. Set a different default first.');
        }
        await this.prisma.$transaction(async (tx) => {
            await tx.account.update({ where: { id: accountId }, data: { isActive: false } });
            await (0, oauth_grant_accounts_util_1.dropAccountFromGrants)(tx, accountId);
        });
        return { success: true };
    }
    async validateAccess(accountId, userId, requiredRole) {
        const membership = await this.prisma.accountMember.findUnique({
            where: { accountId_userId: { accountId, userId } },
        });
        if (!membership) {
            throw new common_1.ForbiddenException('You do not have access to this account');
        }
        if (requiredRole) {
            const roleHierarchy = { owner: 3, editor: 2, viewer: 1 };
            if (roleHierarchy[membership.role] < roleHierarchy[requiredRole]) {
                throw new common_1.ForbiddenException('Insufficient permissions');
            }
        }
        return membership;
    }
    async archiveTrip(accountId, userId, force) {
        const account = await this.prisma.account.findFirst({
            where: { id: accountId, ownerId: userId },
        });
        if (!account) {
            throw new common_1.ForbiddenException('Only the trip owner can archive it');
        }
        if (!force) {
            const unconfirmed = await this.prisma.settleUpTransaction.count({
                where: { accountId, status: 'pending' },
            });
            if (unconfirmed > 0) {
                throw new common_1.BadRequestException('There are unconfirmed settle-up transactions — pass force to archive anyway');
            }
        }
        return this.prisma.account.update({
            where: { id: accountId },
            data: { tripStatus: 'archived' },
        });
    }
    async createDefaultAccount(userId, currencyCode, language = 'en') {
        return this.prisma.$transaction(async (tx) => {
            const account = await tx.account.create({
                data: {
                    name: 'Personal',
                    type: 'personal',
                    currencyCode,
                    ownerId: userId,
                },
            });
            await tx.accountMember.create({
                data: {
                    accountId: account.id,
                    userId,
                    role: 'owner',
                },
            });
            await tx.user.update({
                where: { id: userId },
                data: { defaultAccountId: account.id },
            });
            await this.seedDefaultCategoriesForAccount(tx, account.id, language);
            return account;
        });
    }
};
exports.AccountsService = AccountsService;
exports.AccountsService = AccountsService = AccountsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService])
], AccountsService);
//# sourceMappingURL=accounts.service.js.map