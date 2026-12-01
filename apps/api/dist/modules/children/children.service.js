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
var ChildrenService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChildrenService = void 0;
exports.equalShares = equalShares;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const expense_touch_util_1 = require("../expenses/expense-touch.util");
const child_product_rules_service_1 = require("./child-product-rules.service");
const child_category_rules_util_1 = require("./child-category-rules.util");
const SHARE_SCALE = 10_000;
const SHARE_TOLERANCE = 0.001;
const isUniqueViolation = (e) => typeof e === 'object' && e !== null && e.code === 'P2002';
function equalShares(n) {
    if (n <= 0)
        return [];
    const base = Math.floor(SHARE_SCALE / n);
    const units = Array.from({ length: n }, () => base);
    units[0] += SHARE_SCALE - base * n;
    return units.map((u) => u / SHARE_SCALE);
}
let ChildrenService = ChildrenService_1 = class ChildrenService {
    constructor(prisma, productRules) {
        this.prisma = prisma;
        this.productRules = productRules;
        this.logger = new common_1.Logger(ChildrenService_1.name);
    }
    toChild(row) {
        return {
            id: row.id,
            accountId: row.accountId,
            clientId: row.clientId ?? undefined,
            name: row.name,
            color: row.color ?? undefined,
            archivedAt: row.archivedAt ? row.archivedAt.toISOString() : null,
            encryptedPayload: row.encryptedPayload ?? null,
            encryptionKeyVersion: row.encryptionKeyVersion ?? null,
        };
    }
    async findAll(accountId, includeArchived = false) {
        const rows = await this.prisma.child.findMany({
            where: { accountId, isDeleted: false, ...(includeArchived ? {} : { archivedAt: null }) },
            orderBy: { createdAt: 'asc' },
        });
        return rows.map((r) => this.toChild(r));
    }
    async findOne(accountId, idOrClientId) {
        const child = await this.prisma.child.findFirst({
            where: { accountId, isDeleted: false, OR: [{ id: idOrClientId }, { clientId: idOrClientId }] },
        });
        if (!child)
            throw new common_1.NotFoundException('Child not found');
        return child;
    }
    async create(accountId, userId, dto) {
        void userId;
        const name = dto.name.trim();
        if (!name)
            throw new common_1.BadRequestException('Child name is required');
        if (dto.clientId) {
            const known = await this.prisma.child.findFirst({ where: { accountId, clientId: dto.clientId, isDeleted: false } });
            if (known)
                return this.toChild(known);
        }
        let row;
        try {
            row = await this.prisma.child.upsert({
                where: { accountId_name: { accountId, name } },
                create: { accountId, name, color: dto.color, clientId: dto.clientId },
                update: { isDeleted: false },
            });
        }
        catch (e) {
            if (!isUniqueViolation(e))
                throw e;
            const raced = await this.prisma.child.findFirst({
                where: { accountId, isDeleted: false, OR: [{ name }, ...(dto.clientId ? [{ clientId: dto.clientId }] : [])] },
            });
            if (!raced)
                throw e;
            row = raced;
        }
        if (dto.clientId && row.clientId == null) {
            row = await this.prisma.child.update({ where: { id: row.id }, data: { clientId: dto.clientId } });
        }
        return this.toChild(row);
    }
    async getCategories(accountId, id) {
        const child = await this.findOne(accountId, id);
        const categoryIds = child.categoryIds ?? [];
        return { categoryIds, matchIds: await this.categoryMatchIds(categoryIds) };
    }
    async categoryMatchIds(pks) {
        if (pks.length === 0)
            return [];
        const rows = await this.prisma.category.findMany({ where: { id: { in: pks } }, select: { id: true, clientId: true } });
        return [...new Set(rows.flatMap((r) => [r.id, ...(r.clientId ? [r.clientId] : [])]))];
    }
    async setCategories(accountId, id, dto) {
        const child = await this.findOne(accountId, id);
        const resolved = [];
        for (const raw of dto.categoryIds) {
            const cat = await this.prisma.category.findFirst({
                where: {
                    OR: [{ id: raw }, { clientId: raw }],
                    AND: [{ OR: [{ accountId }, { accountId: null }] }],
                    isDeleted: false,
                    type: 'expense',
                },
                select: { id: true },
            });
            if (!cat)
                throw new common_1.BadRequestException('Unknown expense category');
            if (!resolved.includes(cat.id))
                resolved.push(cat.id);
        }
        await this.prisma.child.update({
            where: { id: child.id },
            data: { categoryIds: resolved, syncVersion: { increment: 1 } },
        });
        const result = await (0, child_category_rules_util_1.applyChildCategoryRules)(this.prisma, accountId);
        return { categoryIds: resolved, matchIds: await this.categoryMatchIds(resolved), ...result };
    }
    async attributionCount(childId) {
        const [links, items, incomes] = await Promise.all([
            this.prisma.expenseChild.count({ where: { childId, expense: { isDeleted: false } } }),
            this.prisma.expenseItem.count({ where: { childId, isDeleted: false, expense: { isDeleted: false } } }),
            this.prisma.income.count({ where: { childBenefitChildId: childId, isDeleted: false } }),
        ]);
        return links + items + incomes;
    }
    async move(accountId, userId, id, dto) {
        if (dto.targetAccountId === accountId)
            throw new common_1.BadRequestException('Already in this account');
        const child = await this.findOne(accountId, id);
        const membership = await this.prisma.accountMember.findUnique({
            where: { accountId_userId: { accountId: dto.targetAccountId, userId } },
            select: { role: true, account: { select: { encryptionTier: true } } },
        });
        if (!membership || membership.role === 'viewer') {
            throw new common_1.ForbiddenException('You cannot edit the target account');
        }
        if ((await this.attributionCount(child.id)) > 0) {
            throw new common_1.ConflictException({ code: 'CHILD_IN_USE', message: 'This child has costs attributed; it cannot move' });
        }
        const encrypted = (membership.account.encryptionTier ?? 0) >= 1;
        const name = dto.name?.trim();
        if (encrypted && !dto.encryptedPayload) {
            throw new common_1.BadRequestException({ code: 'ENCRYPTION_REQUIRED', message: 'The target account is encrypted' });
        }
        if (!encrypted && !name)
            throw new common_1.BadRequestException('Child name is required');
        const clientKey = child.clientId ?? child.id;
        try {
            const moved = await this.prisma.$transaction(async (tx) => {
                await tx.productChildRule.deleteMany({ where: { childId: child.id } });
                return tx.child.update({
                    where: { id: child.id },
                    data: {
                        accountId: dto.targetAccountId,
                        name: encrypted ? `enc:${clientKey}` : name,
                        encryptedPayload: encrypted ? dto.encryptedPayload : null,
                        encryptionKeyVersion: encrypted ? (dto.encryptionKeyVersion ?? null) : null,
                        syncVersion: { increment: 1 },
                    },
                });
            });
            return this.toChild(moved);
        }
        catch (e) {
            if (isUniqueViolation(e)) {
                throw new common_1.ConflictException({ code: 'NAME_TAKEN', message: 'The target account already has a child with this name' });
            }
            throw e;
        }
    }
    async remove(accountId, id) {
        const child = await this.findOne(accountId, id);
        if ((await this.attributionCount(child.id)) > 0) {
            throw new common_1.ConflictException({ code: 'CHILD_IN_USE', message: 'This child has costs attributed; archive it instead' });
        }
        await this.prisma.child.update({
            where: { id: child.id },
            data: { isDeleted: true, syncVersion: { increment: 1 } },
        });
        return { success: true };
    }
    async update(accountId, userId, id, dto) {
        void userId;
        const existing = await this.findOne(accountId, id);
        const name = dto.name?.trim();
        try {
            const updated = await this.prisma.child.update({
                where: { id: existing.id },
                data: {
                    ...(name ? { name } : {}),
                    ...(dto.color !== undefined ? { color: dto.color } : {}),
                    ...(dto.archived !== undefined ? { archivedAt: dto.archived ? new Date() : null } : {}),
                    syncVersion: { increment: 1 },
                },
            });
            return this.toChild(updated);
        }
        catch (e) {
            if (isUniqueViolation(e))
                throw new common_1.ConflictException('A child with this name already exists');
            throw e;
        }
    }
    async resolveExpensePk(accountId, idOrClientId) {
        const expense = await this.prisma.expense.findFirst({
            where: { accountId, isDeleted: false, OR: [{ id: idOrClientId }, { clientId: idOrClientId }] },
            select: { id: true },
        });
        if (!expense)
            throw new common_1.NotFoundException('Expense not found');
        return expense.id;
    }
    validateShares(n, shares) {
        if (shares === undefined)
            return equalShares(n);
        if (shares.length !== n)
            throw new common_1.BadRequestException('shares must have one entry per child');
        if (shares.some((s) => !Number.isFinite(s) || s <= 0 || s > 1)) {
            throw new common_1.BadRequestException('shares must each be greater than 0 and at most 1');
        }
        const sum = shares.reduce((a, b) => a + b, 0);
        if (Math.abs(sum - 1) > SHARE_TOLERANCE)
            throw new common_1.BadRequestException('shares must sum to 1');
        return shares;
    }
    async setExpenseChildren(accountId, userId, expenseId, dto) {
        void userId;
        const expensePk = await this.resolveExpensePk(accountId, expenseId);
        const childPks = [];
        for (const raw of dto.childIds) {
            const child = await this.findOne(accountId, raw);
            if (childPks.includes(child.id))
                throw new common_1.BadRequestException('Each child may appear once');
            childPks.push(child.id);
        }
        const shares = this.validateShares(childPks.length, dto.shares);
        await this.prisma.$transaction(async (tx) => {
            await tx.expenseChild.updateMany({
                where: { expenseId: expensePk, isDeleted: false, childId: { notIn: childPks } },
                data: { isDeleted: true, source: null, syncVersion: { increment: 1 } },
            });
            for (let i = 0; i < childPks.length; i++) {
                await tx.expenseChild.upsert({
                    where: { expenseId_childId: { expenseId: expensePk, childId: childPks[i] } },
                    create: { expenseId: expensePk, childId: childPks[i], share: shares[i], source: null },
                    update: { share: shares[i], isDeleted: false, source: null, syncVersion: { increment: 1 } },
                });
            }
            if (childPks.length > 0) {
                await tx.expenseItem.updateMany({
                    where: { expenseId: expensePk, childId: { not: null } },
                    data: { childId: null, syncVersion: { increment: 1 } },
                });
            }
            await (0, expense_touch_util_1.touchExpenses)(tx, accountId, { id: expensePk });
        });
        return childPks.map((childId, i) => ({ expenseId: expensePk, childId, share: shares[i] }));
    }
    async setItemChild(accountId, userId, expenseId, itemId, childId) {
        void userId;
        const expensePk = await this.resolveExpensePk(accountId, expenseId);
        const item = await this.prisma.expenseItem.findFirst({
            where: { id: itemId, expenseId: expensePk, isDeleted: false },
        });
        if (!item)
            throw new common_1.NotFoundException('Expense item not found');
        const childPk = childId === null ? null : (await this.findOne(accountId, childId)).id;
        await this.prisma.$transaction(async (tx) => {
            await tx.expenseItem.update({
                where: { id: item.id },
                data: { childId: childPk, syncVersion: { increment: 1 } },
            });
            if (childPk) {
                await tx.expenseChild.updateMany({
                    where: { expenseId: expensePk, isDeleted: false },
                    data: { isDeleted: true, source: null, syncVersion: { increment: 1 } },
                });
            }
            await (0, expense_touch_util_1.touchExpenses)(tx, accountId, { id: expensePk });
        });
        if (childPk && !item.encryptedPayload) {
            void this.productRules
                .learn(accountId, item.canonicalName ?? item.description, childPk)
                .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ChildrenService.learnProductChildRule'));
        }
    }
    async suggestions(accountId, names) {
        return this.productRules.suggest(accountId, names);
    }
};
exports.ChildrenService = ChildrenService;
exports.ChildrenService = ChildrenService = ChildrenService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        child_product_rules_service_1.ChildProductRulesService])
], ChildrenService);
//# sourceMappingURL=children.service.js.map