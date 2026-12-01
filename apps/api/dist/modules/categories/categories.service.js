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
exports.CategoriesService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const embedding_service_1 = require("../ai/services/embedding.service");
const cache_service_1 = require("../../common/cache/cache.service");
const deposit_category_1 = require("../../common/utils/deposit-category");
const category_key_util_1 = require("../../common/utils/category-key.util");
let CategoriesService = class CategoriesService {
    constructor(prisma, embeddingService, cacheService) {
        this.prisma = prisma;
        this.embeddingService = embeddingService;
        this.cacheService = cacheService;
    }
    invalidateChatCache(accountId) {
        if (!accountId)
            return;
        void this.cacheService.delByPrefix(`chat:get_category_breakdown:${accountId}:`);
        void this.cacheService.delByPrefix(`chat:get_expenses:${accountId}:`);
    }
    async assertValidParent(accountId, categoryId, parentId, type, childName) {
        const invalid = () => new common_1.BadRequestException('Invalid parent category');
        const parent = await this.prisma.category.findFirst({
            where: { accountId, isDeleted: false, OR: [{ id: parentId }, { clientId: parentId }] },
        });
        if ((0, deposit_category_1.isDepositCategoryName)(childName))
            throw invalid();
        if (!parent)
            throw invalid();
        if (categoryId && parent.id === categoryId)
            throw invalid();
        if (parent.parentId != null)
            throw invalid();
        if (parent.type !== type)
            throw invalid();
        if ((0, deposit_category_1.isDepositCategoryName)(parent.name))
            throw invalid();
        if (categoryId) {
            const liveChildren = await this.prisma.category.count({
                where: { parentId: categoryId, isDeleted: false },
            });
            if (liveChildren > 0)
                throw invalid();
        }
        return parent.id;
    }
    async findAll(accountId) {
        return this.prisma.category.findMany({
            where: {
                OR: [
                    { isSystem: true },
                    { accountId },
                ],
                isDeleted: false,
            },
            orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
        });
    }
    async reuseExisting(existing, accountId, userId, dto) {
        if (!existing.isDeleted)
            return existing;
        const parentId = typeof dto.parentId === 'string' && dto.parentId
            ? await this.assertValidParent(accountId, existing.id, dto.parentId, existing.type, existing.name)
            : dto.parentId;
        let revived;
        try {
            revived = await this.prisma.category.update({
                where: { id: existing.id },
                data: {
                    isDeleted: false,
                    icon: dto.icon,
                    color: dto.color,
                    parentId,
                    userId,
                },
            });
        }
        catch (e) {
            if (e?.code !== 'P2002')
                throw e;
            const live = await this.prisma.category.findMany({
                where: { accountId, type: existing.type, isDeleted: false },
            });
            const winner = (0, category_key_util_1.matchKeyedCategory)(existing.name, existing.type, live);
            if (!winner)
                throw e;
            return winner;
        }
        void this.embeddingService.embedAndStore('category', revived.id, revived.name);
        this.invalidateChatCache(accountId);
        return revived;
    }
    async create(accountId, userId, dto) {
        const type = dto.type ?? 'expense';
        if (dto.clientId) {
            const byClientId = await this.prisma.category.findFirst({
                where: { accountId, clientId: dto.clientId },
            });
            if (byClientId)
                return byClientId;
        }
        const liveRows = await this.prisma.category.findMany({
            where: { accountId, type, isDeleted: false },
        });
        const liveMatch = (0, category_key_util_1.matchKeyedCategory)(dto.name, type, liveRows ?? []);
        if (liveMatch)
            return liveMatch;
        const existing = await this.prisma.category.findFirst({
            where: { accountId, name: dto.name, type },
        });
        if (existing)
            return this.reuseExisting(existing, accountId, userId, dto);
        const parentId = typeof dto.parentId === 'string' && dto.parentId
            ? await this.assertValidParent(accountId, null, dto.parentId, type, dto.name)
            : dto.parentId;
        try {
            const created = await (0, category_key_util_1.createOrReuseKeyed)(this.prisma, {
                accountId,
                userId,
                name: dto.name,
                icon: dto.icon,
                color: dto.color,
                type,
                parentId,
                clientId: dto.clientId ?? undefined,
            });
            void this.embeddingService.embedAndStore('category', created.id, created.name);
            this.invalidateChatCache(accountId);
            return created;
        }
        catch (e) {
            if (e?.code !== 'P2002')
                throw e;
            if (dto.clientId) {
                const racedByClientId = await this.prisma.category.findFirst({
                    where: { accountId, clientId: dto.clientId },
                });
                if (racedByClientId)
                    return racedByClientId;
            }
            const raced = await this.prisma.category.findFirst({
                where: { accountId, name: dto.name, type },
            });
            if (!raced)
                throw e;
            return this.reuseExisting(raced, accountId, userId, dto);
        }
    }
    async resolveCategory(accountId, identifier) {
        return this.prisma.category.findFirst({
            where: {
                AND: [{ OR: [{ accountId }, { isSystem: true }] }, { OR: [{ id: identifier }, { clientId: identifier }] }],
            },
        });
    }
    nameConflict(name, type, conflictIsDeleted) {
        return new common_1.ConflictException({
            statusCode: 409,
            message: 'A category with this name already exists',
            details: { name, type, conflictIsDeleted: conflictIsDeleted ?? false },
        });
    }
    async update(accountId, id, dto) {
        const category = await this.resolveCategory(accountId, id);
        if (!category)
            throw new common_1.NotFoundException('Category not found');
        if (dto?.coicopDivision !== undefined && category.accountId == null) {
            throw new common_1.ForbiddenException('coicopDivision can only be set on an account category');
        }
        const { clientId: _ignoredClientId, systemKey: _ignoredSystemKey, nameCustomized: _ignoredNameCustomized, ...rest } = dto ?? {};
        if (rest.coicopDivision !== undefined)
            rest.coicopSource = 'user';
        if (typeof rest.parentId === 'string' && rest.parentId) {
            if (category.accountId == null)
                throw new common_1.BadRequestException('Invalid parent category');
            rest.parentId = await this.assertValidParent(accountId, category.id, rest.parentId, rest.type ?? category.type, rest.name ?? category.name);
        }
        const name = rest.name ?? category.name;
        const type = rest.type ?? category.type;
        const touchesUnique = category.accountId != null && (name !== category.name || type !== category.type);
        if (touchesUnique) {
            const clash = await this.prisma.category.findFirst({
                where: { accountId: category.accountId, name, type, id: { not: category.id } },
            });
            if (clash)
                throw this.nameConflict(name, type, clash.isDeleted);
        }
        const data = { ...rest };
        if (category.systemKey && rest.name !== undefined && rest.name !== category.name) {
            data.nameCustomized = true;
        }
        if (category.systemKey && rest.type !== undefined && rest.type !== category.type) {
            data.systemKey = null;
            data.nameCustomized = false;
        }
        let updated;
        try {
            updated = await this.prisma.category.update({
                where: { id: category.id },
                data,
            });
        }
        catch (e) {
            if (e?.code !== 'P2002')
                throw e;
            throw this.nameConflict(name, type, null);
        }
        if (rest.name && rest.name !== category.name) {
            void this.embeddingService.embedAndStore('category', updated.id, updated.name);
        }
        this.invalidateChatCache(accountId);
        return updated;
    }
    async remove(accountId, id) {
        const category = await this.resolveCategory(accountId, id);
        if (!category)
            throw new common_1.NotFoundException('Category not found');
        const resolvedId = category.id;
        const [expenses, incomes, budgetCategories, splits, children] = await Promise.all([
            this.prisma.expense.count({
                where: { categoryId: resolvedId, isDeleted: false },
            }),
            this.prisma.income.count({
                where: { categoryId: resolvedId, isDeleted: false },
            }),
            this.prisma.budgetCategory.count({
                where: { categoryId: resolvedId, isDeleted: false },
            }),
            this.prisma.expenseCategorySplit.count({
                where: { categoryId: resolvedId, isDeleted: false },
            }),
            this.prisma.category.count({
                where: { parentId: resolvedId, isDeleted: false },
            }),
        ]);
        const total = expenses + incomes + budgetCategories + splits + children;
        if (total > 0) {
            throw new common_1.ConflictException({
                statusCode: 409,
                message: 'Category has related records',
                details: { expenses, incomes, budgetCategories, splits, children },
            });
        }
        const removed = await this.prisma.category.update({
            where: { id: resolvedId },
            data: { isDeleted: true },
        });
        this.invalidateChatCache(accountId);
        return removed;
    }
};
exports.CategoriesService = CategoriesService;
exports.CategoriesService = CategoriesService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        embedding_service_1.EmbeddingService,
        cache_service_1.CacheService])
], CategoriesService);
//# sourceMappingURL=categories.service.js.map