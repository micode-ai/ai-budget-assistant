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
var SyncService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SyncService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const expenses_service_1 = require("../expenses/expenses.service");
const incomes_service_1 = require("../incomes/incomes.service");
const community_price_service_1 = require("../community-prices/community-price.service");
const anomaly_service_1 = require("../anomaly/anomaly.service");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const handlers_1 = require("./handlers");
const expense_touch_util_1 = require("../expenses/expense-touch.util");
const income_touch_util_1 = require("../incomes/income-touch.util");
const child_category_rules_util_1 = require("../children/child-category-rules.util");
const vehicle_cost_rules_util_1 = require("../vehicles/vehicle-cost-rules.util");
const pet_cost_rules_util_1 = require("../pets/pet-cost-rules.util");
let SyncService = SyncService_1 = class SyncService {
    constructor(prisma, expensesService, incomesService, communityPrices, anomalyService) {
        this.prisma = prisma;
        this.expensesService = expensesService;
        this.incomesService = incomesService;
        this.communityPrices = communityPrices;
        this.anomalyService = anomalyService;
        this.logger = new common_1.Logger(SyncService_1.name);
    }
    get handlerContext() {
        return {
            prisma: this.prisma,
            expensesService: this.expensesService,
            incomesService: this.incomesService,
            communityPrices: this.communityPrices,
            logger: this.logger,
        };
    }
    async pushChanges(accountId, userId, changes) {
        const BATCH_SIZE = 10;
        const results = [];
        for (let i = 0; i < changes.length; i += BATCH_SIZE) {
            const batch = changes.slice(i, i + BATCH_SIZE);
            const batchResults = await Promise.all(batch.map((change) => this.processChange(accountId, userId, change).catch((error) => ({
                entityId: change.entityId,
                status: 'error',
                error: error instanceof Error ? error.message : 'Unknown error',
            }))));
            results.push(...batchResults);
        }
        const splitExpenseIds = new Set();
        changes.forEach((change, i) => {
            if (change.entityType === 'expense_category_split' && change.operation !== 'delete' && results[i]?.status === 'success') {
                splitExpenseIds.add(change.payload.expenseId);
            }
        });
        if (this.anomalyService && splitExpenseIds.size > 0) {
            void this.anomalyService
                .checkCategorySpikes(accountId, userId, Array.from(splitExpenseIds))
                .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'SyncService.checkCategorySpikes'));
        }
        if (changes.some((c) => c.entityType === 'expense')) {
            void (0, child_category_rules_util_1.applyChildCategoryRules)(this.prisma, accountId).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'SyncService.applyChildCategoryRules'));
            void (0, vehicle_cost_rules_util_1.applyVehicleCategoryRules)(this.prisma, accountId).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'SyncService.applyVehicleCategoryRules'));
            void (0, pet_cost_rules_util_1.applyPetCategoryRules)(this.prisma, accountId).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'SyncService.applyPetCategoryRules'));
        }
        await this.prisma.user.update({
            where: { id: userId },
            data: { lastSyncAt: new Date() },
        });
        return results;
    }
    async processChange(accountId, userId, change) {
        switch (change.entityType) {
            case 'expense_tag':
            case 'income_tag':
            case 'project_expense':
            case 'project_income':
            case 'expense_category_split':
                return this.processRelationChange(accountId, change);
            default: {
                const handler = handlers_1.SYNC_ENTITY_HANDLERS[change.entityType];
                if (!handler) {
                    return {
                        entityId: change.entityId,
                        status: 'error',
                        error: `Unknown entity type: ${change.entityType}`,
                    };
                }
                return handler(this.handlerContext, accountId, userId, change);
            }
        }
    }
    async processRelationChange(accountId, change) {
        try {
            if (change.entityType === 'expense_tag') {
                const { payload } = change;
                if (change.operation === 'delete') {
                    await this.prisma.expenseTag.updateMany({ where: { id: change.entityId, expense: { accountId } }, data: { isDeleted: true } });
                    await (0, expense_touch_util_1.touchExpenses)(this.prisma, accountId, { expenseTags: { some: { id: change.entityId } } });
                }
                else {
                    if (!(await this.ownsAll(accountId, { expenseId: payload.expenseId, tagId: payload.tagId })))
                        return notFound(change.entityId);
                    await this.prisma.expenseTag.upsert({
                        where: { expenseId_tagId: { expenseId: payload.expenseId, tagId: payload.tagId } },
                        create: { expenseId: payload.expenseId, tagId: payload.tagId },
                        update: { isDeleted: false },
                    });
                    await (0, expense_touch_util_1.touchExpenses)(this.prisma, accountId, { id: payload.expenseId });
                }
            }
            else if (change.entityType === 'income_tag') {
                const { payload } = change;
                if (change.operation === 'delete') {
                    await this.prisma.incomeTag.updateMany({ where: { id: change.entityId, income: { accountId } }, data: { isDeleted: true } });
                    await (0, income_touch_util_1.touchIncomes)(this.prisma, accountId, { incomeTags: { some: { id: change.entityId } } });
                }
                else {
                    if (!(await this.ownsAll(accountId, { incomeId: payload.incomeId, tagId: payload.tagId })))
                        return notFound(change.entityId);
                    await this.prisma.incomeTag.upsert({
                        where: { incomeId_tagId: { incomeId: payload.incomeId, tagId: payload.tagId } },
                        create: { incomeId: payload.incomeId, tagId: payload.tagId },
                        update: { isDeleted: false },
                    });
                    await (0, income_touch_util_1.touchIncomes)(this.prisma, accountId, { id: payload.incomeId });
                }
            }
            else if (change.entityType === 'project_expense') {
                const { payload } = change;
                if (change.operation === 'delete') {
                    await this.prisma.projectExpense.updateMany({ where: { id: change.entityId, expense: { accountId } }, data: { isDeleted: true } });
                    await (0, expense_touch_util_1.touchExpenses)(this.prisma, accountId, { projectExpenses: { some: { id: change.entityId } } });
                }
                else {
                    if (!(await this.ownsAll(accountId, { expenseId: payload.expenseId, projectId: payload.projectId })))
                        return notFound(change.entityId);
                    await this.prisma.projectExpense.upsert({
                        where: { projectId_expenseId: { projectId: payload.projectId, expenseId: payload.expenseId } },
                        create: { projectId: payload.projectId, expenseId: payload.expenseId },
                        update: { isDeleted: false },
                    });
                    await (0, expense_touch_util_1.touchExpenses)(this.prisma, accountId, { id: payload.expenseId });
                }
            }
            else if (change.entityType === 'project_income') {
                const { payload } = change;
                if (change.operation === 'delete') {
                    await this.prisma.projectIncome.updateMany({ where: { id: change.entityId, income: { accountId } }, data: { isDeleted: true } });
                    await (0, income_touch_util_1.touchIncomes)(this.prisma, accountId, { projectIncomes: { some: { id: change.entityId } } });
                }
                else {
                    if (!(await this.ownsAll(accountId, { incomeId: payload.incomeId, projectId: payload.projectId })))
                        return notFound(change.entityId);
                    await this.prisma.projectIncome.upsert({
                        where: { projectId_incomeId: { projectId: payload.projectId, incomeId: payload.incomeId } },
                        create: { projectId: payload.projectId, incomeId: payload.incomeId },
                        update: { isDeleted: false },
                    });
                    await (0, income_touch_util_1.touchIncomes)(this.prisma, accountId, { id: payload.incomeId });
                }
            }
            else if (change.entityType === 'expense_category_split') {
                const { payload } = change;
                if (change.operation === 'delete') {
                    await this.prisma.expenseCategorySplit.updateMany({ where: { id: change.entityId, expense: { accountId } }, data: { isDeleted: true } });
                    await (0, expense_touch_util_1.touchExpenses)(this.prisma, accountId, { categorySplits: { some: { id: change.entityId } } });
                }
                else {
                    if (!(await this.ownsAll(accountId, { expenseId: payload.expenseId, categoryId: payload.categoryId })))
                        return notFound(change.entityId);
                    await this.prisma.expenseCategorySplit.create({
                        data: {
                            expenseId: payload.expenseId,
                            categoryId: payload.categoryId,
                            amount: payload.amount,
                            percentage: payload.percentage,
                            notes: payload.notes,
                            encryptedPayload: change.encryptedPayload,
                            encryptionKeyVersion: change.encryptionKeyVersion,
                        },
                    });
                    await (0, expense_touch_util_1.touchExpenses)(this.prisma, accountId, { id: payload.expenseId });
                }
            }
            return { entityId: change.entityId, status: 'success' };
        }
        catch (error) {
            return { entityId: change.entityId, status: 'error', error: String(error) };
        }
    }
    async ownsAll(accountId, ids) {
        const checks = [];
        if (ids.expenseId !== undefined)
            checks.push(this.prisma.expense.findFirst({ where: { id: ids.expenseId, accountId }, select: { id: true } }));
        if (ids.incomeId !== undefined)
            checks.push(this.prisma.income.findFirst({ where: { id: ids.incomeId, accountId }, select: { id: true } }));
        if (ids.tagId !== undefined)
            checks.push(this.prisma.tag.findFirst({ where: { id: ids.tagId, accountId }, select: { id: true } }));
        if (ids.projectId !== undefined)
            checks.push(this.prisma.project.findFirst({ where: { id: ids.projectId, accountId }, select: { id: true } }));
        if (ids.categoryId !== undefined)
            checks.push(this.prisma.category.findFirst({ where: { id: ids.categoryId, OR: [{ accountId }, { isSystem: true }] }, select: { id: true } }));
        const rows = await Promise.all(checks);
        return rows.length > 0 && rows.every((r) => r !== null);
    }
    async pullChanges(accountId, userId, since) {
        const [expenses, expenseItems, budgets, categories, incomes, tags, projects, expenseTags, projectExpenses, categorySplits, portfolioHoldings, investmentTransactions, shoppingLists, shoppingListItems, children, expenseChildren] = await Promise.all([
            this.prisma.expense.findMany({
                where: {
                    accountId,
                    updatedAt: { gt: since },
                },
            }),
            this.prisma.expenseItem.findMany({
                where: {
                    expense: { accountId },
                    updatedAt: { gt: since },
                },
            }),
            this.prisma.budget.findMany({
                where: {
                    accountId,
                    updatedAt: { gt: since },
                },
            }),
            this.prisma.category.findMany({
                where: {
                    OR: [{ accountId }, { isSystem: true }],
                    updatedAt: { gt: since },
                },
            }),
            this.prisma.income.findMany({
                where: {
                    accountId,
                    updatedAt: { gt: since },
                },
            }),
            this.prisma.tag.findMany({ where: { accountId, updatedAt: { gt: since } } }),
            this.prisma.project.findMany({ where: { accountId, updatedAt: { gt: since } } }),
            this.prisma.expenseTag.findMany({ where: { updatedAt: { gt: since }, expense: { accountId } } }),
            this.prisma.projectExpense.findMany({ where: { updatedAt: { gt: since }, project: { accountId } } }),
            this.prisma.expenseCategorySplit.findMany({ where: { updatedAt: { gt: since }, expense: { accountId } } }),
            this.prisma.portfolioHolding.findMany({ where: { accountId, updatedAt: { gt: since } }, include: { asset: true } }),
            this.prisma.investmentTransaction.findMany({ where: { accountId, updatedAt: { gt: since } } }),
            this.prisma.shoppingList.findMany({ where: { accountId, updatedAt: { gt: since } } }),
            this.prisma.shoppingListItem.findMany({ where: { accountId, updatedAt: { gt: since } }, include: { shoppingList: { select: { clientId: true } } } }),
            this.prisma.child.findMany({ where: { accountId, updatedAt: { gt: since } } }),
            this.prisma.expenseChild.findMany({ where: { updatedAt: { gt: since }, expense: { accountId } } }),
        ]);
        const changes = [
            ...expenses.map((e) => ({
                entityType: 'expense',
                entityId: e.clientId,
                operation: e.isDeleted ? 'delete' : 'update',
                data: e,
                version: e.syncVersion,
                timestamp: e.updatedAt.toISOString(),
            })),
            ...expenseItems.map((item) => ({
                entityType: 'expense_item',
                entityId: item.id,
                operation: item.isDeleted ? 'delete' : 'update',
                data: item,
                version: item.syncVersion,
                timestamp: item.updatedAt.toISOString(),
            })),
            ...budgets.map((b) => ({
                entityType: 'budget',
                entityId: b.clientId,
                operation: b.isDeleted ? 'delete' : 'update',
                data: b,
                version: b.syncVersion,
                timestamp: b.updatedAt.toISOString(),
            })),
            ...categories.map((c) => ({
                entityType: 'category',
                entityId: c.id,
                operation: c.isDeleted ? 'delete' : 'update',
                data: c,
                version: c.syncVersion,
                timestamp: c.updatedAt.toISOString(),
            })),
            ...incomes.map((i) => ({
                entityType: 'income',
                entityId: i.clientId,
                operation: i.isDeleted ? 'delete' : 'update',
                data: i,
                version: i.syncVersion,
                timestamp: i.updatedAt.toISOString(),
            })),
            ...tags.map((t) => ({
                entityType: 'tag',
                entityId: t.id,
                operation: t.isDeleted ? 'delete' : 'update',
                data: t,
                version: t.syncVersion,
                timestamp: t.updatedAt.toISOString(),
            })),
            ...projects.map((p) => ({
                entityType: 'project',
                entityId: p.clientId,
                operation: p.isDeleted ? 'delete' : 'update',
                data: p,
                version: p.syncVersion,
                timestamp: p.updatedAt.toISOString(),
            })),
            ...expenseTags.map((et) => ({
                entityType: 'expense_tag',
                entityId: et.id,
                operation: et.isDeleted ? 'delete' : 'update',
                data: et,
                version: 1,
                timestamp: et.updatedAt.toISOString(),
            })),
            ...projectExpenses.map((pe) => ({
                entityType: 'project_expense',
                entityId: pe.id,
                operation: pe.isDeleted ? 'delete' : 'update',
                data: pe,
                version: 1,
                timestamp: pe.updatedAt.toISOString(),
            })),
            ...categorySplits.map((cs) => ({
                entityType: 'expense_category_split',
                entityId: cs.id,
                operation: cs.isDeleted ? 'delete' : 'update',
                data: cs,
                version: 1,
                timestamp: cs.updatedAt.toISOString(),
            })),
            ...portfolioHoldings.map((h) => ({
                entityType: 'portfolio_holding',
                entityId: h.clientId,
                operation: h.isDeleted ? 'delete' : 'update',
                data: h,
                version: h.syncVersion,
                timestamp: h.updatedAt.toISOString(),
            })),
            ...investmentTransactions.map((t) => ({
                entityType: 'investment_transaction',
                entityId: t.clientId,
                operation: t.isDeleted ? 'delete' : 'update',
                data: t,
                version: t.syncVersion,
                timestamp: t.updatedAt.toISOString(),
            })),
            ...shoppingLists.map((l) => ({
                entityType: 'shopping_list',
                entityId: l.clientId,
                operation: l.isDeleted ? 'delete' : 'update',
                data: l,
                version: l.syncVersion,
                timestamp: l.updatedAt.toISOString(),
            })),
            ...shoppingListItems.map((it) => ({
                entityType: 'shopping_list_item',
                entityId: it.clientId,
                operation: it.isDeleted ? 'delete' : 'update',
                data: { ...it, shoppingListId: it.shoppingList.clientId },
                version: it.syncVersion,
                timestamp: it.updatedAt.toISOString(),
            })),
            ...children.map((c) => ({
                entityType: 'child',
                entityId: c.clientId ?? c.id,
                operation: c.isDeleted ? 'delete' : 'update',
                data: c,
                version: c.syncVersion,
                timestamp: c.updatedAt.toISOString(),
            })),
            ...expenseChildren.map((ec) => ({
                entityType: 'expense_child',
                entityId: ec.id,
                operation: ec.isDeleted ? 'delete' : 'update',
                data: { ...ec, share: Number(ec.share) },
                version: ec.syncVersion,
                timestamp: ec.updatedAt.toISOString(),
            })),
        ];
        return {
            changes,
            serverTimestamp: new Date().toISOString(),
        };
    }
};
exports.SyncService = SyncService;
exports.SyncService = SyncService = SyncService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(3, (0, common_1.Optional)()),
    __param(4, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        expenses_service_1.ExpensesService,
        incomes_service_1.IncomesService,
        community_price_service_1.CommunityPriceService,
        anomaly_service_1.AnomalyService])
], SyncService);
function notFound(entityId) {
    return { entityId, status: 'error', error: 'Entity not found' };
}
//# sourceMappingURL=sync.service.js.map