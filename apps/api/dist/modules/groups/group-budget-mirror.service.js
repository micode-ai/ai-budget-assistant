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
var GroupBudgetMirrorService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.GroupBudgetMirrorService = void 0;
const common_1 = require("@nestjs/common");
const crypto_1 = require("crypto");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const fx_1 = require("../../common/utils/fx");
const notifications_service_1 = require("../notifications/notifications.service");
const exchange_rate_service_1 = require("../currency-exchange/exchange-rate.service");
const group_budget_mirror_1 = require("./group-budget-mirror");
const group_budget_mirror_links_1 = require("./group-budget-mirror.links");
const group_budget_mirror_shared_1 = require("./group-budget-mirror.shared");
const group_budget_mirror_support_1 = require("./group-budget-mirror.support");
const group_budget_mirror_teardown_1 = require("./group-budget-mirror.teardown");
let GroupBudgetMirrorService = GroupBudgetMirrorService_1 = class GroupBudgetMirrorService {
    constructor(prisma, rates, cache, notifications) {
        this.prisma = prisma;
        this.rates = rates;
        this.cache = cache;
        this.logger = new common_1.Logger(GroupBudgetMirrorService_1.name);
        this.support = new group_budget_mirror_support_1.GroupBudgetMirrorSupport(prisma, cache, this.logger);
        this.teardownSvc = new group_budget_mirror_teardown_1.GroupBudgetMirrorTeardown(prisma, this.support);
        this.links = new group_budget_mirror_links_1.GroupBudgetMirrorCashLinks(prisma, cache, this.support, this.logger, notifications);
    }
    afterLedgerWrite(groupId) {
        void this.reconcileGroup(groupId).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'GroupBudgetMirrorService.afterLedgerWrite'));
    }
    afterPersonalWrite(accountId, userId) {
        void this.reconcileForAccount(accountId, userId).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'GroupBudgetMirrorService.afterPersonalWrite'));
    }
    async reconcileGroup(groupId) {
        const members = await this.prisma.expenseGroupMember.findMany({
            where: { groupId, removedAt: null, userId: { not: null }, budgetMirrorFrom: { not: null } },
            select: { id: true },
        });
        for (const m of members)
            await this.reconcileMember(m.id);
    }
    async reconcileForAccount(accountId, userId) {
        const members = await this.prisma.expenseGroupMember.findMany({
            where: { userId, budgetAccountId: accountId, removedAt: null, budgetMirrorFrom: { not: null } },
            select: { id: true },
        });
        for (const m of members)
            await this.reconcileMember(m.id);
    }
    async getMirror(groupId, memberId, userId) {
        return this.support.viewOf(groupId, memberId, userId);
    }
    async enable(groupId, memberId, userId, dto) {
        const member = await this.prisma.expenseGroupMember.findFirst({
            where: { id: memberId, groupId, userId, removedAt: null },
            select: { id: true, budgetAccountId: true, budgetMirrorFrom: true },
        });
        if (!member)
            throw new common_1.NotFoundException('Group not found');
        const target = await this.support.checkAccount(userId, dto.accountId);
        if (!target.ok)
            this.support.refuse(target.reason);
        if (target.account.role !== 'owner') {
            const memberCount = await this.prisma.accountMember.count({ where: { accountId: dto.accountId } });
            if (target.account.type !== 'personal' || memberCount > 1) {
                throw new common_1.ForbiddenException({
                    code: 'MIRROR_ACCOUNT_SHARED_NEEDS_OWNER',
                    message: 'Only the owner of a shared account can count group shares in it',
                });
            }
        }
        let categoryId = null;
        if (dto.categoryId) {
            const cat = await this.prisma.category.findFirst({
                where: {
                    id: dto.categoryId,
                    isDeleted: false,
                    type: 'expense',
                    OR: [{ accountId: dto.accountId }, { accountId: null, isSystem: true }],
                },
                select: { id: true },
            });
            if (!cat)
                throw new common_1.NotFoundException({ code: 'CATEGORY_NOT_FOUND', message: 'Category not found' });
            categoryId = cat.id;
        }
        const sameAccount = member.budgetMirrorFrom != null && member.budgetAccountId === dto.accountId;
        await this.prisma.$transaction(async (tx) => {
            if (member.budgetMirrorFrom != null && member.budgetAccountId && !sameAccount) {
                await this.teardownSvc.teardown(tx, member.id, userId, member.budgetAccountId);
            }
            await tx.expenseGroupMember.update({
                where: { id: member.id },
                data: {
                    budgetMirrorFrom: sameAccount ? member.budgetMirrorFrom : (0, group_budget_mirror_1.mirrorStartFor)(new Date()),
                    budgetAccountId: dto.accountId,
                    budgetCategoryId: categoryId,
                },
            });
        });
        await this.reconcileMember(member.id);
        return this.support.viewOf(groupId, member.id, userId);
    }
    async disable(groupId, memberId, userId) {
        const member = await this.prisma.expenseGroupMember.findFirst({
            where: { id: memberId, groupId, userId },
            select: { id: true, budgetAccountId: true, budgetMirrorFrom: true },
        });
        if (!member)
            throw new common_1.NotFoundException('Group not found');
        await this.prisma.$transaction(async (tx) => {
            if (member.budgetAccountId)
                await this.teardownSvc.teardown(tx, member.id, userId, member.budgetAccountId);
            await tx.expenseGroupMember.update({
                where: { id: member.id },
                data: { budgetMirrorFrom: null, budgetAccountId: null, budgetCategoryId: null },
            });
        });
    }
    teardownGroup(tx, groupId) {
        return this.teardownSvc.teardownGroup(tx, groupId);
    }
    teardownMember(tx, memberId) {
        return this.teardownSvc.teardownMember(tx, memberId);
    }
    checkAccount(userId, accountId) {
        return this.support.checkAccount(userId, accountId);
    }
    getLinks(groupId, memberId, userId) {
        return this.links.getLinks(groupId, memberId, userId);
    }
    createLink(groupId, memberId, userId, dto) {
        return this.links.createLink(groupId, memberId, userId, dto);
    }
    acceptSuggestion(groupId, memberId, userId, suggestionId) {
        return this.links.acceptSuggestion(groupId, memberId, userId, suggestionId);
    }
    rejectSuggestion(groupId, memberId, userId, suggestionId) {
        return this.links.rejectSuggestion(groupId, memberId, userId, suggestionId);
    }
    unlink(groupId, memberId, userId, linkId) {
        return this.links.unlink(groupId, memberId, userId, linkId);
    }
    async reconcileMember(memberId) {
        const m = await this.support.mirrorMember(memberId);
        if (!m)
            return 'off';
        const elig = await this.support.checkAccount(m.userId, m.budgetAccountId);
        if (!elig.ok)
            return 'paused';
        const data = await this.support.loadLegs(m);
        const changedRows = await this.syncShareRows(m, elig.account, data);
        const changedLinks = await this.links.syncCashLinks(m, elig.account, data.legs);
        if (changedRows || changedLinks)
            this.support.bustCaches(m.budgetAccountId);
        return 'active';
    }
    async syncShareRows(m, account, data) {
        const existing = await this.prisma.expense.findMany({
            where: { groupMemberId: m.id, accountId: account.id, groupExpenseId: { not: null } },
            select: { id: true, groupExpenseId: true, isDeleted: true, date: true, groupShareAmount: true },
        });
        const plan = (0, group_budget_mirror_1.planShareRows)(data.expenses.map((e) => ({ groupExpenseId: e.id, share: e.share, date: e.date })), (existing ?? []).map((r) => ({
            id: r.id,
            groupExpenseId: r.groupExpenseId,
            isDeleted: r.isDeleted,
            date: new Date(r.date),
            groupShareAmount: r.groupShareAmount == null ? null : Number(r.groupShareAmount),
        })));
        const needsPrice = plan.create.length > 0 || plan.update.some((u) => u.reprice);
        const groupCurrency = m.group.currencyCode;
        const rates = needsPrice && account.currencyCode !== groupCurrency ? await (0, fx_1.getRatesSafe)(this.rates, account.currencyCode) : null;
        const price = (share) => {
            const converted = (0, fx_1.convertAmount)(share, groupCurrency, account.currencyCode, rates);
            return converted == null ? { amount: share, currencyCode: groupCurrency } : { amount: converted, currencyCode: account.currencyCode };
        };
        const desc = new Map(data.expenses.map((e) => [e.id, e.description]));
        for (const d of plan.create) {
            try {
                await this.prisma.expense.create({
                    data: {
                        clientId: (0, crypto_1.randomUUID)(),
                        userId: m.userId,
                        paidByUserId: m.userId,
                        accountId: account.id,
                        categoryId: m.budgetCategoryId,
                        ...price(d.share),
                        description: `${m.group.name}: ${desc.get(d.groupExpenseId) ?? ''}`.slice(0, 200),
                        date: d.date,
                        source: 'group',
                        groupExpenseId: d.groupExpenseId,
                        groupMemberId: m.id,
                        groupShareAmount: d.share,
                    },
                });
            }
            catch (e) {
                if (!(0, group_budget_mirror_shared_1.isP2002)(e))
                    throw e;
            }
        }
        for (const u of plan.update) {
            await this.prisma.expense.updateMany({
                where: { id: u.id, isDeleted: false },
                data: {
                    ...(u.reprice ? { ...price(u.desired.share), groupShareAmount: u.desired.share } : {}),
                    date: u.desired.date,
                    syncVersion: { increment: 1 },
                },
            });
        }
        if (plan.remove.length) {
            await this.prisma.expense.updateMany({
                where: { id: { in: plan.remove }, isDeleted: false },
                data: { isDeleted: true, groupExpenseId: null, groupMemberId: null, groupShareAmount: null, syncVersion: { increment: 1 } },
            });
        }
        if (plan.detach.length) {
            await this.prisma.expense.updateMany({
                where: { id: { in: plan.detach }, isDeleted: true },
                data: { groupExpenseId: null, groupMemberId: null, groupShareAmount: null },
            });
        }
        return plan.create.length + plan.update.length + plan.remove.length > 0;
    }
};
exports.GroupBudgetMirrorService = GroupBudgetMirrorService;
exports.GroupBudgetMirrorService = GroupBudgetMirrorService = GroupBudgetMirrorService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(3, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        exchange_rate_service_1.ExchangeRateService,
        cache_service_1.CacheService,
        notifications_service_1.NotificationsService])
], GroupBudgetMirrorService);
//# sourceMappingURL=group-budget-mirror.service.js.map