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
var ExpensesService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ExpensesService = void 0;
const transaction_revisions_service_1 = require("../transaction-revisions/transaction-revisions.service");
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const gamification_service_1 = require("../gamification/gamification.service");
const cache_service_1 = require("../../common/cache/cache.service");
const anomaly_service_1 = require("../anomaly/anomaly.service");
const merchant_rules_service_1 = require("../merchant-rules/merchant-rules.service");
const trip_share_calculator_1 = require("./trip-share-calculator");
const receipt_category_split_1 = require("../../common/utils/receipt-category-split");
const expense_location_util_1 = require("./expense-location.util");
const expense_cache_util_1 = require("./expense-cache.util");
const expense_category_resolver_util_1 = require("./expense-category-resolver.util");
const receipt_split_service_1 = require("../receipt-split/receipt-split.service");
const expense_created_hooks_service_1 = require("./expense-created-hooks.service");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const expense_touch_util_1 = require("./expense-touch.util");
const receipt_parts_util_1 = require("./receipt-parts.util");
const child_category_rules_util_1 = require("../children/child-category-rules.util");
const vehicle_cost_rules_util_1 = require("../vehicles/vehicle-cost-rules.util");
const pet_cost_rules_util_1 = require("../pets/pet-cost-rules.util");
let ExpensesService = ExpensesService_1 = class ExpensesService {
    constructor(prisma, gamificationService, cacheService, anomalyService, merchantRules, receiptSplitService, createdHooks, revisions) {
        this.prisma = prisma;
        this.gamificationService = gamificationService;
        this.cacheService = cacheService;
        this.anomalyService = anomalyService;
        this.merchantRules = merchantRules;
        this.receiptSplitService = receiptSplitService;
        this.createdHooks = createdHooks;
        this.revisions = revisions;
        this.logger = new common_1.Logger(ExpensesService_1.name);
    }
    toExpenseResponse(expense) {
        const { user, createdByOAuthClient, createdByOAuthClientId: _dbClientId, ...rest } = expense;
        if (Array.isArray(rest.expenseChildren)) {
            rest.expenseChildren = rest.expenseChildren.map((l) => ({
                expenseId: l.expenseId,
                childId: l.childId,
                share: Number(l.share),
            }));
        }
        return {
            ...rest,
            createdByUserName: user?.name ?? null,
            createdByApp: createdByOAuthClient
                ? { id: createdByOAuthClient.clientId, name: createdByOAuthClient.name }
                : null,
        };
    }
    async invalidateChatCache(accountId) {
        await (0, expense_cache_util_1.invalidateExpenseChatCache)(this.cacheService, accountId);
    }
    async resolveCategoryId(categoryId, accountId, fallbackName) {
        return (0, expense_category_resolver_util_1.resolveExpenseCategoryId)(this.prisma, categoryId, accountId, 'expense', fallbackName);
    }
    async rebuildCategorySplits(client, expensePk, total) {
        const existing = await client.expenseCategorySplit.findMany({
            where: { expenseId: expensePk, isDeleted: false },
            select: { id: true, categoryId: true, amount: true },
        });
        if (existing.length === 0)
            return;
        const expense = await client.expense.findUnique({
            where: { id: expensePk },
            select: { discountAmount: true },
        });
        const items = await client.expenseItem.findMany({
            where: { expenseId: expensePk, isDeleted: false },
            orderBy: { sortOrder: 'asc' },
            select: {
                totalPrice: true,
                lineDiscount: true,
                categoryId: true,
                category: { select: { name: true } },
            },
        });
        const derivedFromItems = items.some((item) => !!item.categoryId);
        const splits = derivedFromItems
            ? (0, receipt_category_split_1.buildCategorySplits)({
                items: items.map((item, index) => ({
                    index,
                    amount: Number(item.totalPrice),
                    lineDiscount: item.lineDiscount ? Number(item.lineDiscount) : undefined,
                    categoryId: item.categoryId,
                    categoryName: item.category?.name ?? null,
                })),
                total,
                discount: expense?.discountAmount != null ? Number(expense.discountAmount) : null,
            })
            : (0, receipt_category_split_1.rescaleSplits)(existing.map((split) => ({ categoryId: split.categoryId, amount: Number(split.amount) })), total);
        await client.expenseCategorySplit.updateMany({
            where: { expenseId: expensePk, isDeleted: false },
            data: { isDeleted: true },
        });
        if (splits.length > 0) {
            await client.expenseCategorySplit.createMany({
                data: splits.map((split) => ({
                    expenseId: expensePk,
                    categoryId: split.categoryId,
                    amount: split.amount,
                    percentage: split.percentage,
                })),
            });
        }
    }
    async create(accountId, userId, dto, options = {}) {
        let resolvedItemCategoryIds = [];
        let extraParts;
        if (dto.receiptImageParts !== undefined && dto.receiptImageParts !== null) {
            if (!dto.receiptImageBase64)
                throw new common_1.BadRequestException('parts_without_image');
            extraParts = (0, receipt_parts_util_1.decodeReceiptParts)(dto.receiptImageParts, 0, receipt_parts_util_1.RECEIPT_EXTRA_PARTS_MAX);
        }
        const result = await this.prisma.$transaction(async (tx) => {
            const receiptImage = dto.receiptImageBase64
                ? Buffer.from(dto.receiptImageBase64, 'base64')
                : undefined;
            const receiptMimeType = dto.receiptMimeType || (receiptImage ? 'image/jpeg' : undefined);
            const existing = await tx.expense.findUnique({
                where: { accountId_clientId: { accountId, clientId: dto.localId } },
                select: { id: true },
            });
            const isNew = !existing;
            const resolvedCategoryId = await this.resolveCategoryId(dto.categoryId, accountId, dto.categoryName);
            const source = dto.source === 'group' ? 'manual' : dto.source;
            const expenseData = {
                accountId,
                userId,
                clientId: dto.localId,
                amount: dto.amount,
                discountAmount: dto.discountAmount,
                depositAmount: dto.depositAmount,
                currencyCode: dto.currencyCode,
                description: dto.description,
                notes: dto.notes,
                merchant: dto.merchant,
                categoryId: resolvedCategoryId,
                date: new Date(dto.date),
                time: dto.time,
                ...(0, expense_location_util_1.buildLocationColumns)(dto.location),
                source,
                receiptImage,
                receiptMimeType,
                ...(dto.receiptFingerprint && { receiptFingerprint: dto.receiptFingerprint }),
                isRecurring: dto.isRecurring ?? false,
                recurringId: dto.recurringId,
                recurringPeriod: dto.recurringPeriod,
                isDebt: dto.isDebt ?? false,
                isDebtRepayment: dto.isDebtRepayment ?? false,
                debtContactName: dto.debtContactName,
                debtDueDate: dto.debtDueDate ? new Date(dto.debtDueDate) : undefined,
                relatedDebtIncomeId: dto.relatedDebtIncomeId,
                paidByUserId: dto.paidByUserId ?? userId,
                ...(dto.encryptedPayload !== undefined && { encryptedPayload: dto.encryptedPayload }),
                ...(dto.encryptionKeyVersion !== undefined && { encryptionKeyVersion: dto.encryptionKeyVersion }),
                ...(dto.externalRef !== undefined && { externalRef: dto.externalRef }),
                ...(options.createdByOAuthClientId && { createdByOAuthClientId: options.createdByOAuthClientId }),
            };
            const updateData = {
                amount: dto.amount,
                discountAmount: dto.discountAmount,
                depositAmount: dto.depositAmount,
                currencyCode: dto.currencyCode,
                description: dto.description,
                notes: dto.notes,
                merchant: dto.merchant,
                categoryId: resolvedCategoryId,
                date: new Date(dto.date),
                ...(0, expense_location_util_1.buildLocationColumns)(dto.location),
                source,
                receiptImage,
                receiptMimeType,
                ...(dto.receiptFingerprint && { receiptFingerprint: dto.receiptFingerprint }),
                isDeleted: false,
                isRecurring: dto.isRecurring ?? false,
                recurringId: dto.recurringId,
                recurringPeriod: dto.recurringPeriod,
                isDebt: dto.isDebt ?? false,
                isDebtRepayment: dto.isDebtRepayment ?? false,
                debtContactName: dto.debtContactName,
                debtDueDate: dto.debtDueDate ? new Date(dto.debtDueDate) : undefined,
                relatedDebtIncomeId: dto.relatedDebtIncomeId,
                paidByUserId: dto.paidByUserId ?? userId,
                ...(dto.encryptedPayload !== undefined && { encryptedPayload: dto.encryptedPayload }),
                ...(dto.encryptionKeyVersion !== undefined && { encryptionKeyVersion: dto.encryptionKeyVersion }),
            };
            const expense = await tx.expense.upsert({
                where: { accountId_clientId: { accountId, clientId: dto.localId } },
                create: expenseData,
                update: updateData,
                include: { category: true },
            });
            if (receiptImage) {
                await this.writeReceiptParts(tx, expense.id, extraParts ?? [], !isNew);
            }
            const hasItems = !!dto.items && dto.items.length > 0;
            const itemsAlreadyStored = hasItems &&
                !isNew &&
                (await tx.expenseItem.count({ where: { expenseId: expense.id, isDeleted: false } })) > 0;
            if (dto.items && hasItems && !itemsAlreadyStored) {
                const distinctItemCategoryIds = Array.from(new Set(dto.items.map((item) => item.categoryId).filter((c) => !!c)));
                const resolvedByRawId = new Map();
                for (const rawCategoryId of distinctItemCategoryIds) {
                    resolvedByRawId.set(rawCategoryId, await this.resolveCategoryId(rawCategoryId, accountId));
                }
                resolvedItemCategoryIds = dto.items.map((item) => item.categoryId ? resolvedByRawId.get(item.categoryId) ?? null : null);
                await tx.expenseItem.createMany({
                    data: dto.items.map((item, index) => ({
                        expenseId: expense.id,
                        description: item.description,
                        canonicalName: item.canonicalName ?? null,
                        categoryId: resolvedItemCategoryIds[index],
                        quantity: item.quantity ?? 1,
                        unitPrice: item.unitPrice ?? 0,
                        totalPrice: item.totalPrice,
                        lineDiscount: item.lineDiscount ?? 0,
                        sortOrder: item.sortOrder ?? index,
                    })),
                    skipDuplicates: true,
                });
            }
            if (dto.tagIds && dto.tagIds.length > 0) {
                const existingTags = await tx.tag.findMany({
                    where: { accountId, id: { in: dto.tagIds } },
                    select: { id: true },
                });
                const validTagIds = existingTags.map((t) => t.id);
                if (validTagIds.length > 0) {
                    await tx.expenseTag.createMany({
                        data: validTagIds.map((tagId) => ({
                            expenseId: expense.id,
                            tagId,
                        })),
                        skipDuplicates: true,
                    });
                    await tx.tag.updateMany({
                        where: { id: { in: validTagIds } },
                        data: { usageCount: { increment: 1 } },
                    });
                }
            }
            if (dto.projectId) {
                const project = await tx.project.findFirst({
                    where: { accountId, isDeleted: false, OR: [{ id: dto.projectId }, { clientId: dto.projectId }] },
                    select: { id: true },
                });
                if (project) {
                    await tx.projectExpense.upsert({
                        where: { projectId_expenseId: { projectId: project.id, expenseId: expense.id } },
                        create: { projectId: project.id, expenseId: expense.id },
                        update: { isDeleted: false },
                    });
                }
            }
            if (dto.splits && dto.splits.length > 0) {
                const resolvedSplits = await Promise.all(dto.splits.map(async (split) => {
                    const resolvedId = await this.resolveCategoryId(split.categoryId, accountId);
                    return resolvedId ? { ...split, categoryId: resolvedId } : null;
                }));
                const validSplits = resolvedSplits.filter((s) => s !== null);
                if (validSplits.length > 0) {
                    await tx.expenseCategorySplit.createMany({
                        data: validSplits.map(split => ({
                            expenseId: expense.id,
                            categoryId: split.categoryId,
                            amount: split.amount,
                            percentage: split.percentage,
                            notes: split.notes,
                        })),
                    });
                }
            }
            const full = await tx.expense.findUnique({
                where: { id: expense.id },
                include: {
                    category: true,
                    items: { where: { isDeleted: false }, orderBy: { sortOrder: 'asc' } },
                    expenseTags: { where: { isDeleted: false }, include: { tag: true } },
                    categorySplits: { where: { isDeleted: false }, include: { category: true } },
                    projectExpenses: { where: { isDeleted: false }, include: { project: true } },
                    user: { select: { name: true } },
                    createdByOAuthClient: { select: { clientId: true, name: true } },
                },
            });
            if (dto.shares && dto.shares.length > 0 && full) {
                const resolved = (0, trip_share_calculator_1.resolveShares)(Number(full.amount), dto.splitType ?? 'equal', dto.shares);
                await tx.tripExpenseShare.deleteMany({ where: { expenseId: full.id } });
                await tx.tripExpenseShare.createMany({
                    data: resolved.map((r) => ({
                        expenseId: full.id,
                        userId: r.userId,
                        shareType: dto.splitType ?? 'equal',
                        shareAmount: r.shareAmount,
                    })),
                });
            }
            return { expense: this.toExpenseResponse(full), isNew };
        });
        this.gamificationService
            .checkAchievements(accountId, userId)
            .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ExpensesService.checkAchievements'));
        this.invalidateChatCache(accountId).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ExpensesService.invalidateChatCache'));
        if (result.isNew && result.expense) {
            const learnableItems = (dto.items ?? [])
                .map((item, index) => ({ item, categoryId: resolvedItemCategoryIds[index] }))
                .filter((entry) => entry.categoryId && (entry.item.description?.trim() || entry.item.canonicalName?.trim()))
                .map((entry) => ({
                ruleKey: (entry.item.description?.trim() || entry.item.canonicalName?.trim()),
                categoryId: entry.categoryId,
            }));
            void this.createdHooks
                .onExpenseCreated(accountId, userId, result.expense, learnableItems, {
                mergeWithExpenseId: dto.mergeWithExpenseId,
                scanAttestation: dto.scanAttestation,
            })
                .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ExpensesService.onExpenseCreated'));
            void (0, child_category_rules_util_1.applyChildCategoryRules)(this.prisma, accountId).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ExpensesService.applyChildCategoryRules#create'));
            void (0, vehicle_cost_rules_util_1.applyVehicleCategoryRules)(this.prisma, accountId).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ExpensesService.applyVehicleCategoryRules#create'));
            void (0, pet_cost_rules_util_1.applyPetCategoryRules)(this.prisma, accountId).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ExpensesService.applyPetCategoryRules#create'));
        }
        return result;
    }
    async findAll(accountId, filters) {
        const { page = 1, limit = 20, startDate, endDate, categoryId, search } = filters;
        const skip = (page - 1) * limit;
        const where = {
            accountId,
            isDeleted: false,
        };
        if (startDate) {
            where.date = { ...where.date, gte: new Date(startDate) };
        }
        if (endDate) {
            where.date = { ...where.date, lte: new Date(endDate) };
        }
        if (categoryId) {
            where.categoryId = categoryId;
        }
        if (search) {
            where.OR = [
                { description: { contains: search, mode: 'insensitive' } },
                { notes: { contains: search, mode: 'insensitive' } },
            ];
        }
        if (filters.isDebt !== undefined) {
            where.isDebt = filters.isDebt;
        }
        if (filters.isDebtRepayment !== undefined) {
            where.isDebtRepayment = filters.isDebtRepayment;
        }
        const [expenses, total] = await Promise.all([
            this.prisma.expense.findMany({
                where,
                select: {
                    id: true,
                    userId: true,
                    accountId: true,
                    clientId: true,
                    categoryId: true,
                    amount: true,
                    discountAmount: true,
                    depositAmount: true,
                    currencyCode: true,
                    description: true,
                    notes: true,
                    merchant: true,
                    date: true,
                    time: true,
                    locationLat: true,
                    locationLng: true,
                    locationName: true,
                    receiptUrl: true,
                    isRecurring: true,
                    recurringId: true,
                    recurringPeriod: true,
                    source: true,
                    externalRef: true,
                    isDebt: true,
                    isDebtRepayment: true,
                    isPlanned: true,
                    isSplitReceivable: true,
                    userSubscriptionId: true,
                    paidByUserId: true,
                    debtContactName: true,
                    debtDueDate: true,
                    relatedDebtIncomeId: true,
                    isDeleted: true,
                    syncVersion: true,
                    encryptedPayload: true,
                    encryptionKeyVersion: true,
                    createdAt: true,
                    updatedAt: true,
                    category: true,
                    items: {
                        where: { isDeleted: false },
                        orderBy: { sortOrder: 'asc' },
                    },
                    expenseTags: {
                        where: { isDeleted: false },
                        include: { tag: true },
                    },
                    expenseChildren: {
                        where: { isDeleted: false },
                        select: { expenseId: true, childId: true, share: true },
                    },
                    categorySplits: {
                        where: { isDeleted: false },
                        include: { category: true },
                    },
                    projectExpenses: {
                        where: { isDeleted: false },
                        include: { project: true },
                    },
                    user: { select: { name: true } },
                    createdByOAuthClient: { select: { clientId: true, name: true } },
                },
                orderBy: { date: 'desc' },
                skip,
                take: limit,
            }),
            this.prisma.expense.count({ where }),
        ]);
        return {
            data: expenses.map(e => this.toExpenseResponse(e)),
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
                hasNext: page * limit < total,
                hasPrev: page > 1,
            },
        };
    }
    async findOne(accountId, id) {
        const expense = await this.prisma.expense.findFirst({
            where: {
                accountId,
                isDeleted: false,
                OR: [{ id }, { clientId: id }],
            },
            include: {
                category: true,
                items: { where: { isDeleted: false }, orderBy: { sortOrder: 'asc' } },
                expenseTags: { where: { isDeleted: false }, include: { tag: true } },
                expenseChildren: { where: { isDeleted: false }, select: { expenseId: true, childId: true, share: true } },
                categorySplits: { where: { isDeleted: false }, include: { category: true } },
                projectExpenses: { where: { isDeleted: false }, include: { project: true } },
                user: { select: { name: true } },
                createdByOAuthClient: { select: { clientId: true, name: true } },
            },
        });
        if (!expense) {
            throw new common_1.NotFoundException('Expense not found');
        }
        return this.toExpenseResponse(expense);
    }
    async update(accountId, id, dto, editorUserId) {
        const expense = await this.findOne(accountId, id);
        const mirrorOwned = expense.source === 'group';
        const resolvedCategoryId = await (0, expense_category_resolver_util_1.resolveCategoryIdForUpdate)(this.prisma, dto.categoryId, accountId);
        return this.prisma.$transaction(async (tx) => {
            const expenseUpdateData = {
                amount: mirrorOwned ? undefined : dto.amount,
                discountAmount: dto.discountAmount,
                depositAmount: dto.depositAmount,
                currencyCode: mirrorOwned ? undefined : dto.currencyCode,
                description: dto.description,
                notes: dto.notes,
                merchant: dto.merchant === undefined ? undefined : dto.merchant,
                categoryId: resolvedCategoryId,
                date: dto.date && !mirrorOwned ? new Date(dto.date) : undefined,
                time: dto.time,
                ...(0, expense_location_util_1.buildLocationColumns)(dto.location),
                isRecurring: dto.isRecurring,
                recurringId: dto.recurringId,
                recurringPeriod: dto.recurringPeriod,
                isDebt: dto.isDebt,
                isDebtRepayment: dto.isDebtRepayment,
                debtContactName: dto.debtContactName,
                debtDueDate: dto.debtDueDate ? new Date(dto.debtDueDate) : dto.debtDueDate === null ? null : undefined,
                relatedDebtIncomeId: dto.relatedDebtIncomeId,
                paidByUserId: dto.paidByUserId,
                syncVersion: { increment: 1 },
                ...(dto.encryptedPayload !== undefined && { encryptedPayload: dto.encryptedPayload }),
                ...(dto.encryptionKeyVersion !== undefined && { encryptionKeyVersion: dto.encryptionKeyVersion }),
            };
            await tx.expense.update({
                where: { id: expense.id },
                data: expenseUpdateData,
            });
            if (!mirrorOwned && dto.amount !== undefined && Number(dto.amount) !== Number(expense.amount)) {
                await this.rebuildCategorySplits(tx, expense.id, Number(dto.amount));
            }
            if (dto.tagIds !== undefined) {
                await tx.expenseTag.updateMany({
                    where: { expenseId: expense.id, isDeleted: false },
                    data: { isDeleted: true },
                });
                if (dto.tagIds.length > 0) {
                    const existingTags = await tx.tag.findMany({
                        where: { accountId, id: { in: dto.tagIds } },
                        select: { id: true },
                    });
                    const validTagIds = existingTags.map((t) => t.id);
                    if (validTagIds.length > 0) {
                        await tx.expenseTag.createMany({
                            data: validTagIds.map((tagId) => ({
                                expenseId: expense.id,
                                tagId,
                            })),
                            skipDuplicates: true,
                        });
                        await tx.expenseTag.updateMany({
                            where: { expenseId: expense.id, tagId: { in: validTagIds } },
                            data: { isDeleted: false },
                        });
                        await tx.tag.updateMany({
                            where: { id: { in: validTagIds } },
                            data: { usageCount: { increment: 1 } },
                        });
                    }
                }
            }
            if (dto.projectId !== undefined) {
                const project = dto.projectId
                    ? await tx.project.findFirst({
                        where: { accountId, isDeleted: false, OR: [{ id: dto.projectId }, { clientId: dto.projectId }] },
                        select: { id: true },
                    })
                    : null;
                if (!dto.projectId || project) {
                    await tx.projectExpense.updateMany({
                        where: { expenseId: expense.id, isDeleted: false },
                        data: { isDeleted: true },
                    });
                    if (project) {
                        await tx.projectExpense.upsert({
                            where: { projectId_expenseId: { projectId: project.id, expenseId: expense.id } },
                            create: { projectId: project.id, expenseId: expense.id },
                            update: { isDeleted: false },
                        });
                    }
                }
            }
            if (dto.shares && dto.shares.length > 0) {
                const resolved = (0, trip_share_calculator_1.resolveShares)(Number(dto.amount ?? expense.amount), dto.splitType ?? 'equal', dto.shares);
                await tx.tripExpenseShare.deleteMany({ where: { expenseId: expense.id } });
                await tx.tripExpenseShare.createMany({
                    data: resolved.map((r) => ({
                        expenseId: expense.id,
                        userId: r.userId,
                        shareType: dto.splitType ?? 'equal',
                        shareAmount: r.shareAmount,
                    })),
                });
            }
            const refreshed = await tx.expense.findUnique({
                where: { id: expense.id },
                include: {
                    category: true,
                    items: { where: { isDeleted: false }, orderBy: { sortOrder: 'asc' } },
                    expenseTags: { where: { isDeleted: false }, include: { tag: true } },
                    categorySplits: { where: { isDeleted: false }, include: { category: true } },
                    projectExpenses: { where: { isDeleted: false }, include: { project: true } },
                    user: { select: { name: true } },
                    createdByOAuthClient: { select: { clientId: true, name: true } },
                },
            });
            await this.revisions?.record(tx, {
                accountId,
                userId: editorUserId,
                entityType: 'expense',
                entityId: expense.id,
                before: expense,
                after: refreshed,
            });
            return refreshed;
        }).then((updated) => {
            this.invalidateChatCache(accountId).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ExpensesService.invalidateChatCache'));
            if (updated?.merchant && dto.categoryId !== undefined && resolvedCategoryId) {
                const merchantNormalized = updated.merchant.trim().toLowerCase();
                this.merchantRules
                    .upsertRule(accountId, merchantNormalized, resolvedCategoryId)
                    .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ExpensesService.upsertMerchantRule'));
            }
            if (dto.categoryId !== undefined) {
                void (0, child_category_rules_util_1.applyChildCategoryRules)(this.prisma, accountId).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ExpensesService.applyChildCategoryRules#update'));
                void (0, vehicle_cost_rules_util_1.applyVehicleCategoryRules)(this.prisma, accountId).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ExpensesService.applyVehicleCategoryRules#update'));
                void (0, pet_cost_rules_util_1.applyPetCategoryRules)(this.prisma, accountId).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ExpensesService.applyPetCategoryRules#update'));
            }
            return updated ? this.toExpenseResponse(updated) : updated;
        });
    }
    async remove(accountId, id) {
        const expense = await this.findOne(accountId, id);
        await this.prisma.expense.update({
            where: { id: expense.id },
            data: {
                isDeleted: true,
                syncVersion: { increment: 1 },
            },
        });
        this.invalidateChatCache(accountId).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ExpensesService.invalidateChatCache'));
        void this.anomalyService.dismissForExpense(accountId, expense.id);
        void this.receiptSplitService.expireForExpense(expense.id);
        return { success: true };
    }
    async stopRecurring(accountId, id) {
        const expense = await this.findOne(accountId, id);
        const data = { isRecurring: false, syncVersion: { increment: 1 } };
        const recurringId = expense.recurringId;
        if (recurringId) {
            await this.prisma.expense.updateMany({
                where: { accountId, recurringId, isDeleted: false },
                data,
            });
        }
        else {
            await this.prisma.expense.update({ where: { id: expense.id }, data });
        }
        this.invalidateChatCache(accountId).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ExpensesService.invalidateChatCache'));
        return { id: expense.id, isRecurring: false };
    }
    async getByClientId(accountId, clientId) {
        return this.prisma.expense.findUnique({
            where: { accountId_clientId: { accountId, clientId } },
        });
    }
    async resolveExpenseRow(accountId, id) {
        const expense = await this.prisma.expense.findFirst({
            where: {
                accountId,
                isDeleted: false,
                OR: [{ id }, { clientId: id }],
            },
            select: { id: true, amount: true },
        });
        if (!expense)
            throw new common_1.NotFoundException('Expense not found');
        return expense;
    }
    async getItems(accountId, expenseId) {
        const { id: expensePk } = await this.resolveExpenseRow(accountId, expenseId);
        return this.prisma.expenseItem.findMany({
            where: { expenseId: expensePk, isDeleted: false },
            orderBy: { sortOrder: 'asc' },
        });
    }
    async createItem(accountId, expenseId, dto) {
        const { id: expensePk, amount } = await this.resolveExpenseRow(accountId, expenseId);
        const created = await this.prisma.expenseItem.create({
            data: {
                expenseId: expensePk,
                description: dto.description,
                quantity: dto.quantity ?? 1,
                unitPrice: dto.unitPrice ?? 0,
                totalPrice: dto.totalPrice,
                lineDiscount: dto.lineDiscount ?? 0,
                sortOrder: dto.sortOrder ?? 0,
            },
        });
        await this.rebuildCategorySplits(this.prisma, expensePk, Number(amount));
        await (0, expense_touch_util_1.touchExpenses)(this.prisma, accountId, { id: expensePk });
        return created;
    }
    async updateItem(accountId, expenseId, itemId, dto) {
        const { id: expensePk, amount } = await this.resolveExpenseRow(accountId, expenseId);
        const item = await this.prisma.expenseItem.findFirst({
            where: { id: itemId, expenseId: expensePk, isDeleted: false },
        });
        if (!item)
            throw new common_1.NotFoundException('Expense item not found');
        const updated = await this.prisma.expenseItem.update({
            where: { id: itemId },
            data: {
                description: dto.description,
                quantity: dto.quantity,
                unitPrice: dto.unitPrice,
                totalPrice: dto.totalPrice,
                lineDiscount: dto.lineDiscount,
                sortOrder: dto.sortOrder,
                syncVersion: { increment: 1 },
            },
        });
        await this.rebuildCategorySplits(this.prisma, expensePk, Number(amount));
        await (0, expense_touch_util_1.touchExpenses)(this.prisma, accountId, { id: expensePk });
        return updated;
    }
    async removeItem(accountId, expenseId, itemId) {
        const { id: expensePk, amount } = await this.resolveExpenseRow(accountId, expenseId);
        const item = await this.prisma.expenseItem.findFirst({
            where: { id: itemId, expenseId: expensePk, isDeleted: false },
        });
        if (!item)
            throw new common_1.NotFoundException('Expense item not found');
        await this.prisma.expenseItem.update({
            where: { id: itemId },
            data: { isDeleted: true, syncVersion: { increment: 1 } },
        });
        await this.rebuildCategorySplits(this.prisma, expensePk, Number(amount));
        await (0, expense_touch_util_1.touchExpenses)(this.prisma, accountId, { id: expensePk });
        return { success: true };
    }
    async getReceiptImage(accountId, expenseId) {
        const expense = await this.prisma.expense.findFirst({
            where: {
                accountId,
                isDeleted: false,
                OR: [{ id: expenseId }, { clientId: expenseId }],
            },
            select: { receiptImage: true, receiptMimeType: true },
        });
        if (!expense)
            throw new common_1.NotFoundException('Expense not found');
        if (!expense.receiptImage)
            throw new common_1.NotFoundException('No receipt image found');
        return {
            imageBase64: expense.receiptImage.toString('base64'),
            mimeType: expense.receiptMimeType || 'image/jpeg',
        };
    }
    async saveReceiptImage(accountId, expenseId, imageBase64, mimeType) {
        const { id: expensePk } = await this.resolveExpenseRow(accountId, expenseId);
        const imageBuffer = Buffer.from(imageBase64, 'base64');
        await this.prisma.$transaction(async (tx) => {
            await tx.expense.update({
                where: { id: expensePk },
                data: {
                    receiptImage: imageBuffer,
                    receiptMimeType: mimeType ?? 'image/jpeg',
                    syncVersion: { increment: 1 },
                },
            });
            await tx.expenseReceiptPart.deleteMany({ where: { expenseId: expensePk } });
        });
        return { success: true };
    }
    async deleteReceiptImage(accountId, expenseId) {
        const { id: expensePk } = await this.resolveExpenseRow(accountId, expenseId);
        await this.prisma.$transaction(async (tx) => {
            await tx.expense.update({
                where: { id: expensePk },
                data: {
                    receiptImage: null,
                    receiptMimeType: null,
                    syncVersion: { increment: 1 },
                },
            });
            await tx.expenseReceiptPart.deleteMany({ where: { expenseId: expensePk } });
        });
        return { success: true };
    }
    async getReceiptParts(accountId, expenseId, from) {
        if (from !== undefined && from >= 2) {
            const row = await this.prisma.expense.findFirst({
                where: { accountId, isDeleted: false, OR: [{ id: expenseId }, { clientId: expenseId }] },
                select: {
                    id: true,
                    receiptParts: {
                        where: { index: { gte: from } },
                        select: { index: true, image: true, mimeType: true },
                        orderBy: { index: 'asc' },
                    },
                },
            });
            if (!row)
                throw new common_1.NotFoundException('Expense not found');
            return row.receiptParts.map((p) => ({
                index: p.index,
                imageBase64: Buffer.from(p.image).toString('base64'),
                mimeType: p.mimeType,
            }));
        }
        const expense = await this.prisma.expense.findFirst({
            where: { accountId, isDeleted: false, OR: [{ id: expenseId }, { clientId: expenseId }] },
            select: {
                id: true,
                receiptImage: true,
                receiptMimeType: true,
                receiptParts: { select: { index: true, image: true, mimeType: true }, orderBy: { index: 'asc' } },
            },
        });
        if (!expense)
            throw new common_1.NotFoundException('Expense not found');
        if (!expense.receiptImage)
            return [];
        return [
            {
                index: 1,
                imageBase64: Buffer.from(expense.receiptImage).toString('base64'),
                mimeType: expense.receiptMimeType || 'image/jpeg',
            },
            ...expense.receiptParts.map((p) => ({
                index: p.index,
                imageBase64: Buffer.from(p.image).toString('base64'),
                mimeType: p.mimeType,
            })),
        ];
    }
    async saveReceiptParts(accountId, expenseId, parts) {
        const decoded = (0, receipt_parts_util_1.decodeReceiptParts)(parts, 1, receipt_parts_util_1.RECEIPT_PARTS_MAX_TOTAL);
        const { id: expensePk } = await this.resolveExpenseRow(accountId, expenseId);
        const [first, ...rest] = decoded;
        await this.prisma.$transaction(async (tx) => {
            await tx.expense.update({
                where: { id: expensePk },
                data: { receiptImage: first.image, receiptMimeType: first.mimeType, syncVersion: { increment: 1 } },
            });
            await this.writeReceiptParts(tx, expensePk, rest, true);
        });
        return { success: true };
    }
    async writeReceiptParts(tx, expensePk, extra, clearExisting) {
        if (clearExisting || extra.length > 0) {
            await tx.expenseReceiptPart.deleteMany({ where: { expenseId: expensePk } });
        }
        if (extra.length === 0)
            return;
        await tx.expenseReceiptPart.createMany({
            data: extra.map((p, i) => ({ expenseId: expensePk, index: i + 2, image: p.image, mimeType: p.mimeType })),
        });
    }
    async setSplits(accountId, expenseId, splits) {
        const expense = await this.prisma.expense.findFirst({
            where: { id: expenseId, accountId, isDeleted: false },
        });
        if (!expense)
            throw new common_1.NotFoundException('Expense not found');
        const resolvedCategoryIds = [];
        for (const split of splits) {
            const resolved = await this.resolveCategoryId(split.categoryId, accountId);
            if (!resolved)
                throw new common_1.BadRequestException(`Unknown category: ${split.categoryId}`);
            resolvedCategoryIds.push(resolved);
        }
        return this.prisma.$transaction(async (tx) => {
            await tx.expenseCategorySplit.updateMany({
                where: { expenseId, isDeleted: false },
                data: { isDeleted: true },
            });
            await tx.expenseCategorySplit.createMany({
                data: splits.map((split, i) => ({
                    expenseId,
                    categoryId: resolvedCategoryIds[i],
                    amount: split.amount,
                    percentage: split.percentage,
                    notes: split.notes,
                })),
            });
            await (0, expense_touch_util_1.touchExpenses)(tx, accountId, { id: expense.id });
            const result = await tx.expense.findUnique({
                where: { id: expenseId },
                include: {
                    category: true,
                    items: { where: { isDeleted: false } },
                    expenseTags: { where: { isDeleted: false }, include: { tag: true } },
                    categorySplits: { where: { isDeleted: false }, include: { category: true } },
                    projectExpenses: { where: { isDeleted: false }, include: { project: true } },
                    user: { select: { name: true } },
                    createdByOAuthClient: { select: { clientId: true, name: true } },
                },
            });
            return result ? this.toExpenseResponse(result) : result;
        });
    }
    async removeSplits(accountId, expenseId) {
        const expense = await this.prisma.expense.findFirst({
            where: { id: expenseId, accountId, isDeleted: false },
        });
        if (!expense)
            throw new common_1.NotFoundException('Expense not found');
        await this.prisma.$transaction(async (tx) => {
            await tx.expenseCategorySplit.updateMany({
                where: { expenseId, isDeleted: false },
                data: { isDeleted: true },
            });
            await (0, expense_touch_util_1.touchExpenses)(tx, accountId, { id: expense.id });
        });
        return { success: true };
    }
};
exports.ExpensesService = ExpensesService;
exports.ExpensesService = ExpensesService = ExpensesService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(7, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        gamification_service_1.GamificationService,
        cache_service_1.CacheService,
        anomaly_service_1.AnomalyService,
        merchant_rules_service_1.MerchantRulesService,
        receipt_split_service_1.ReceiptSplitService,
        expense_created_hooks_service_1.ExpenseCreatedHooksService,
        transaction_revisions_service_1.TransactionRevisionsService])
], ExpensesService);
//# sourceMappingURL=expenses.service.js.map