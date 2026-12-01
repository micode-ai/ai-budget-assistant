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
var BackupsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.BackupsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
class RestoreAbort extends Error {
}
function remap(map, id) {
    return id ? (map.get(id) ?? null) : null;
}
function mappedIds(map, rows, key) {
    const out = new Set();
    for (const r of rows ?? []) {
        const id = remap(map, r?.[key]);
        if (id)
            out.add(id);
    }
    return [...out];
}
const BACKUP_VERSION = 1;
const MAX_BACKUP_SIZE = 50 * 1024 * 1024;
let BackupsService = BackupsService_1 = class BackupsService {
    constructor(prisma) {
        this.prisma = prisma;
        this.logger = new common_1.Logger(BackupsService_1.name);
    }
    async exportBackup(accountId, userId) {
        const account = await this.prisma.account.findUnique({
            where: { id: accountId },
            select: { encryptionEnabled: true, encryptionTier: true },
        });
        if (!account)
            throw new common_1.NotFoundException('Account not found');
        const [expenses, incomes, budgets, categories, tags, projects, walletBalances, currencyExchanges, children] = await Promise.all([
            this.prisma.expense.findMany({
                where: { accountId, isDeleted: false },
                include: {
                    items: { where: { isDeleted: false } },
                    expenseTags: { where: { isDeleted: false } },
                    expenseChildren: { where: { isDeleted: false } },
                    categorySplits: { where: { isDeleted: false } },
                    projectExpenses: { where: { isDeleted: false } },
                },
            }),
            this.prisma.income.findMany({
                where: { accountId, isDeleted: false },
                include: {
                    incomeTags: { where: { isDeleted: false } },
                    projectIncomes: { where: { isDeleted: false } },
                },
            }),
            this.prisma.budget.findMany({ where: { accountId, isDeleted: false } }),
            this.prisma.category.findMany({ where: { accountId, isDeleted: false } }),
            this.prisma.tag.findMany({ where: { accountId, isDeleted: false } }),
            this.prisma.project.findMany({ where: { accountId, isDeleted: false } }),
            this.prisma.walletBalance.findMany({ where: { accountId, isDeleted: false } }),
            this.prisma.currencyExchange.findMany({ where: { accountId, isDeleted: false } }),
            this.prisma.child.findMany({ where: { accountId, isDeleted: false } }),
        ]);
        for (const exp of expenses) {
            exp.receiptImage = undefined;
            exp.receiptParts = undefined;
        }
        const entityCounts = {
            expenses: expenses.length,
            incomes: incomes.length,
            budgets: budgets.length,
            categories: categories.length,
            tags: tags.length,
            projects: projects.length,
            walletBalances: walletBalances.length,
            currencyExchanges: currencyExchanges.length,
            children: children.length,
        };
        const fileName = `backup_${accountId.slice(0, 8)}_${new Date().toISOString().split('T')[0]}.json`;
        const backup = {
            version: BACKUP_VERSION,
            appVersion: '1.0.0',
            exportedAt: new Date().toISOString(),
            accountId,
            fileName,
            encrypted: account.encryptionEnabled,
            encryptionTier: account.encryptionTier,
            entityCounts,
            data: {
                expenses,
                incomes,
                budgets,
                categories,
                tags,
                projects,
                walletBalances,
                currencyExchanges,
                children,
            },
        };
        const jsonStr = JSON.stringify(backup);
        const fileSize = Buffer.byteLength(jsonStr, 'utf-8');
        if (fileSize > MAX_BACKUP_SIZE) {
            throw new common_1.BadRequestException(`Backup size (${Math.round(fileSize / 1024 / 1024)}MB) exceeds maximum of 50MB`);
        }
        await this.prisma.backupHistory.create({
            data: {
                userId,
                accountId,
                version: BACKUP_VERSION,
                entityCounts,
                encrypted: account.encryptionEnabled,
                encryptionKeyVersion: null,
                fileSize,
            },
        });
        return { jsonStr, fileName };
    }
    async restoreBackup(accountId, userId, dto) {
        let backup;
        try {
            backup = JSON.parse(dto.data);
        }
        catch {
            throw new common_1.BadRequestException('Invalid backup format: not valid JSON');
        }
        if (!backup.version || backup.version > BACKUP_VERSION) {
            throw new common_1.BadRequestException(`Unsupported backup version: ${backup.version}`);
        }
        if (!backup.data) {
            throw new common_1.BadRequestException('Invalid backup: missing data field');
        }
        const restoredCounts = {};
        const skippedCounts = {};
        const errors = [];
        try {
            await this.prisma.$transaction(async (tx) => {
                let categoryIdMap = new Map();
                if (backup.data.categories?.length) {
                    const { restored, skipped, errs, idMap } = await this.restoreCategories(tx, accountId, userId, backup.data.categories, dto.overwrite);
                    categoryIdMap = idMap;
                    restoredCounts.categories = restored;
                    skippedCounts.categories = skipped;
                    errors.push(...errs);
                }
                let tagIdMap = new Map();
                let projectIdMap = new Map();
                if (backup.data.tags?.length) {
                    const { restored, skipped, errs, idMap } = await this.restoreTags(tx, accountId, backup.data.tags, dto.overwrite);
                    tagIdMap = idMap;
                    restoredCounts.tags = restored;
                    skippedCounts.tags = skipped;
                    errors.push(...errs);
                }
                if (backup.data.projects?.length) {
                    const { restored, skipped, errs, idMap } = await this.restoreProjects(tx, accountId, backup.data.projects, dto.overwrite);
                    projectIdMap = idMap;
                    restoredCounts.projects = restored;
                    skippedCounts.projects = skipped;
                    errors.push(...errs);
                }
                let childIdMap = new Map();
                if (backup.data.children?.length) {
                    const { restored, skipped, errs, idMap } = await this.restoreChildren(tx, accountId, backup.data.children, dto.overwrite);
                    childIdMap = idMap;
                    restoredCounts.children = restored;
                    skippedCounts.children = skipped;
                    errors.push(...errs);
                }
                if (backup.data.budgets?.length) {
                    const { restored, skipped, errs } = await this.restoreBudgets(tx, accountId, userId, backup.data.budgets, dto.overwrite);
                    restoredCounts.budgets = restored;
                    skippedCounts.budgets = skipped;
                    errors.push(...errs);
                }
                if (backup.data.walletBalances?.length) {
                    const { restored, skipped, errs } = await this.restoreWalletBalances(tx, accountId, userId, backup.data.walletBalances, dto.overwrite);
                    restoredCounts.walletBalances = restored;
                    skippedCounts.walletBalances = skipped;
                    errors.push(...errs);
                }
                const maps = { category: categoryIdMap, tag: tagIdMap, project: projectIdMap, child: childIdMap };
                if (backup.data.expenses?.length) {
                    const { restored, skipped, errs } = await this.restoreExpenses(tx, accountId, userId, backup.data.expenses, dto.overwrite, maps);
                    restoredCounts.expenses = restored;
                    skippedCounts.expenses = skipped;
                    errors.push(...errs);
                }
                if (backup.data.incomes?.length) {
                    const { restored, skipped, errs } = await this.restoreIncomes(tx, accountId, userId, backup.data.incomes, dto.overwrite, maps);
                    restoredCounts.incomes = restored;
                    skippedCounts.incomes = skipped;
                    errors.push(...errs);
                }
                if (backup.data.currencyExchanges?.length) {
                    const { restored, skipped, errs } = await this.restoreCurrencyExchanges(tx, accountId, userId, backup.data.currencyExchanges, dto.overwrite);
                    restoredCounts.currencyExchanges = restored;
                    skippedCounts.currencyExchanges = skipped;
                    errors.push(...errs);
                }
                if (errors.length > 0)
                    throw new RestoreAbort();
            }, { timeout: 180_000, maxWait: 10_000 });
        }
        catch (e) {
            if (e instanceof RestoreAbort) {
                this.logger.warn(`Backup restore for account ${accountId} rolled back with ${errors.length} error(s)`);
                return { restoredCounts: {}, skippedCounts: {}, errors };
            }
            throw e;
        }
        return { restoredCounts, skippedCounts, errors };
    }
    async getHistory(accountId, userId) {
        const history = await this.prisma.backupHistory.findMany({
            where: { accountId, userId },
            orderBy: { createdAt: 'desc' },
            take: 20,
            select: {
                id: true,
                version: true,
                entityCounts: true,
                encrypted: true,
                fileSize: true,
                createdAt: true,
            },
        });
        return history.map(h => ({ ...h, createdAt: h.createdAt.toISOString() }));
    }
    async restoreCategories(tx, accountId, userId, categories, overwrite) {
        let restored = 0, skipped = 0;
        const errs = [];
        const idMap = new Map();
        const createdIds = new Set();
        for (const cat of categories) {
            try {
                const existing = await tx.category.findFirst({
                    where: { accountId, name: cat.name, type: cat.type },
                });
                if (existing) {
                    idMap.set(cat.id, existing.id);
                    if (!overwrite) {
                        skipped++;
                        continue;
                    }
                    await tx.category.update({
                        where: { id: existing.id },
                        data: { icon: cat.icon, color: cat.color, encryptedPayload: cat.encryptedPayload, encryptionKeyVersion: cat.encryptionKeyVersion },
                    });
                }
                else {
                    const created = await tx.category.create({
                        data: { accountId, userId, name: cat.name, icon: cat.icon, color: cat.color, type: cat.type, isSystem: false, encryptedPayload: cat.encryptedPayload, encryptionKeyVersion: cat.encryptionKeyVersion },
                    });
                    idMap.set(cat.id, created.id);
                    createdIds.add(cat.id);
                }
                restored++;
            }
            catch (e) {
                errs.push(`category ${cat.name}: ${e instanceof Error ? e.message : String(e)}`);
            }
        }
        for (const cat of categories) {
            if (!cat.parentId || !createdIds.has(cat.id))
                continue;
            const targetId = idMap.get(cat.id);
            const newParentId = idMap.get(cat.parentId);
            if (!targetId || !newParentId)
                continue;
            try {
                await tx.category.update({ where: { id: targetId }, data: { parentId: newParentId } });
            }
            catch (e) {
                errs.push(`category parent ${cat.name}: ${e instanceof Error ? e.message : String(e)}`);
            }
        }
        return { restored, skipped, errs, idMap };
    }
    async restoreTags(tx, accountId, tags, overwrite) {
        let restored = 0, skipped = 0;
        const errs = [];
        const idMap = new Map();
        for (const tag of tags) {
            try {
                const existing = await tx.tag.findFirst({ where: { accountId, name: tag.name } });
                if (existing)
                    idMap.set(tag.id, existing.id);
                if (existing && !overwrite) {
                    skipped++;
                    continue;
                }
                if (existing && overwrite) {
                    await tx.tag.update({ where: { id: existing.id }, data: { color: tag.color, icon: tag.icon, encryptedPayload: tag.encryptedPayload, encryptionKeyVersion: tag.encryptionKeyVersion } });
                }
                else {
                    const created = await tx.tag.create({ data: { accountId, name: tag.name, color: tag.color, icon: tag.icon, usageCount: tag.usageCount || 0, encryptedPayload: tag.encryptedPayload, encryptionKeyVersion: tag.encryptionKeyVersion } });
                    idMap.set(tag.id, created.id);
                }
                restored++;
            }
            catch (e) {
                errs.push(`tag ${tag.name}: ${e instanceof Error ? e.message : String(e)}`);
            }
        }
        return { restored, skipped, errs, idMap };
    }
    async restoreChildren(tx, accountId, children, overwrite) {
        let restored = 0, skipped = 0;
        const errs = [];
        const idMap = new Map();
        for (const ch of children) {
            try {
                const existing = await tx.child.findFirst({ where: { accountId, name: ch.name } });
                if (existing)
                    idMap.set(ch.id, existing.id);
                if (existing?.isDeleted && !overwrite) {
                    await tx.child.update({ where: { id: existing.id }, data: { isDeleted: false, color: ch.color, archivedAt: ch.archivedAt ? new Date(ch.archivedAt) : null } });
                    restored++;
                    continue;
                }
                if (existing && !overwrite) {
                    skipped++;
                    continue;
                }
                const archivedAt = ch.archivedAt ? new Date(ch.archivedAt) : null;
                if (existing && overwrite) {
                    await tx.child.update({ where: { id: existing.id }, data: { color: ch.color, archivedAt, isDeleted: false, encryptedPayload: ch.encryptedPayload, encryptionKeyVersion: ch.encryptionKeyVersion } });
                }
                else {
                    const clientTaken = ch.clientId ? await tx.child.findFirst({ where: { accountId, clientId: ch.clientId } }) : null;
                    const created = await tx.child.create({ data: { accountId, name: ch.name, color: ch.color, archivedAt, clientId: clientTaken ? null : (ch.clientId ?? null), encryptedPayload: ch.encryptedPayload, encryptionKeyVersion: ch.encryptionKeyVersion } });
                    idMap.set(ch.id, created.id);
                }
                restored++;
            }
            catch (e) {
                errs.push(`child ${ch.id}: ${e instanceof Error ? e.message : String(e)}`);
            }
        }
        return { restored, skipped, errs, idMap };
    }
    async restoreProjects(tx, accountId, projects, overwrite) {
        let restored = 0, skipped = 0;
        const errs = [];
        const idMap = new Map();
        for (const proj of projects) {
            try {
                const existing = await tx.project.findFirst({ where: { accountId, clientId: proj.clientId } });
                if (existing)
                    idMap.set(proj.id, existing.id);
                if (existing && !overwrite) {
                    skipped++;
                    continue;
                }
                if (existing && overwrite) {
                    await tx.project.update({ where: { id: existing.id }, data: { name: proj.name, description: proj.description, color: proj.color, icon: proj.icon, startDate: proj.startDate, endDate: proj.endDate, budget: proj.budget, currencyCode: proj.currencyCode, isArchived: proj.isArchived, encryptedPayload: proj.encryptedPayload, encryptionKeyVersion: proj.encryptionKeyVersion } });
                }
                else {
                    const created = await tx.project.create({ data: { accountId, clientId: proj.clientId, name: proj.name, description: proj.description, color: proj.color, icon: proj.icon, startDate: proj.startDate, endDate: proj.endDate, budget: proj.budget, currencyCode: proj.currencyCode, isArchived: proj.isArchived || false, encryptedPayload: proj.encryptedPayload, encryptionKeyVersion: proj.encryptionKeyVersion } });
                    idMap.set(proj.id, created.id);
                }
                restored++;
            }
            catch (e) {
                errs.push(`project ${proj.name}: ${e instanceof Error ? e.message : String(e)}`);
            }
        }
        return { restored, skipped, errs, idMap };
    }
    async restoreBudgets(tx, accountId, userId, budgets, overwrite) {
        let restored = 0, skipped = 0;
        const errs = [];
        for (const b of budgets) {
            try {
                const existing = await tx.budget.findFirst({ where: { accountId, clientId: b.clientId } });
                if (existing && !overwrite) {
                    skipped++;
                    continue;
                }
                if (existing && overwrite) {
                    await tx.budget.update({ where: { id: existing.id }, data: { name: b.name, amount: b.amount, currencyCode: b.currencyCode, period: b.period, startDate: b.startDate, endDate: b.endDate, alertThreshold: b.alertThreshold, isActive: b.isActive, encryptedPayload: b.encryptedPayload, encryptionKeyVersion: b.encryptionKeyVersion } });
                }
                else {
                    await tx.budget.create({ data: { accountId, userId, clientId: b.clientId, name: b.name, amount: b.amount, currencyCode: b.currencyCode || 'USD', period: b.period || 'monthly', startDate: b.startDate, alertThreshold: b.alertThreshold ?? 80, isActive: b.isActive ?? true, encryptedPayload: b.encryptedPayload, encryptionKeyVersion: b.encryptionKeyVersion } });
                }
                restored++;
            }
            catch (e) {
                errs.push(`budget ${b.name}: ${e instanceof Error ? e.message : String(e)}`);
            }
        }
        return { restored, skipped, errs };
    }
    async restoreWalletBalances(tx, accountId, userId, wallets, overwrite) {
        let restored = 0, skipped = 0;
        const errs = [];
        for (const w of wallets) {
            try {
                const existing = await tx.walletBalance.findFirst({ where: { accountId, clientId: w.clientId } });
                if (existing && !overwrite) {
                    skipped++;
                    continue;
                }
                if (existing && overwrite) {
                    await tx.walletBalance.update({ where: { id: existing.id }, data: { initialAmount: w.initialAmount, encryptedPayload: w.encryptedPayload, encryptionKeyVersion: w.encryptionKeyVersion } });
                }
                else {
                    await tx.walletBalance.create({ data: { accountId, userId, clientId: w.clientId, currencyCode: w.currencyCode, initialAmount: w.initialAmount, encryptedPayload: w.encryptedPayload, encryptionKeyVersion: w.encryptionKeyVersion } });
                }
                restored++;
            }
            catch (e) {
                errs.push(`wallet ${w.currencyCode}: ${e instanceof Error ? e.message : String(e)}`);
            }
        }
        return { restored, skipped, errs };
    }
    async restoreExpenses(tx, accountId, userId, expenses, overwrite, maps) {
        let restored = 0, skipped = 0;
        const errs = [];
        for (const exp of expenses) {
            try {
                const existing = await tx.expense.findFirst({ where: { accountId, clientId: exp.clientId } });
                if (existing && !overwrite) {
                    skipped++;
                    continue;
                }
                const data = {
                    userId, accountId, clientId: exp.clientId,
                    categoryId: remap(maps.category, exp.categoryId),
                    amount: exp.amount, discountAmount: exp.discountAmount, depositAmount: exp.depositAmount,
                    currencyCode: exp.currencyCode || 'USD',
                    description: exp.description, notes: exp.notes, merchant: exp.merchant,
                    date: new Date(exp.date), time: exp.time,
                    locationLat: exp.locationLat, locationLng: exp.locationLng, locationName: exp.locationName,
                    receiptUrl: exp.receiptUrl, receiptFingerprint: exp.receiptFingerprint,
                    isRecurring: exp.isRecurring || false, recurringId: exp.recurringId, recurringPeriod: exp.recurringPeriod,
                    source: !exp.source || exp.source === 'group' ? 'manual' : exp.source,
                    externalRef: await this.freeExternalRef(tx, 'expense', accountId, exp.externalRef, exp.clientId),
                    isDebt: exp.isDebt || false, isDebtRepayment: exp.isDebtRepayment || false,
                    debtContactName: exp.debtContactName, debtDueDate: exp.debtDueDate ? new Date(exp.debtDueDate) : null,
                    isPlanned: exp.isPlanned || false, isSplitReceivable: false,
                    encryptedPayload: exp.encryptedPayload, encryptionKeyVersion: exp.encryptionKeyVersion,
                };
                let expenseId;
                if (existing && overwrite) {
                    await tx.expense.update({ where: { id: existing.id }, data });
                    expenseId = existing.id;
                }
                else {
                    expenseId = (await tx.expense.create({ data })).id;
                }
                await this.restoreExpenseChildren(tx, expenseId, exp, maps, !!existing);
                restored++;
            }
            catch (e) {
                errs.push(`expense ${exp.clientId}: ${e instanceof Error ? e.message : String(e)}`);
            }
        }
        return { restored, skipped, errs };
    }
    async restoreExpenseChildren(tx, expenseId, exp, maps, replacing) {
        if (replacing) {
            await tx.expenseItem.updateMany({ where: { expenseId, isDeleted: false }, data: { isDeleted: true } });
            await tx.expenseCategorySplit.updateMany({ where: { expenseId, isDeleted: false }, data: { isDeleted: true } });
            await tx.expenseTag.updateMany({ where: { expenseId, isDeleted: false }, data: { isDeleted: true } });
            await tx.projectExpense.updateMany({ where: { expenseId, isDeleted: false }, data: { isDeleted: true } });
            await tx.expenseChild.updateMany({ where: { expenseId, isDeleted: false }, data: { isDeleted: true } });
        }
        const items = (exp.items ?? []);
        if (items.length) {
            await tx.expenseItem.createMany({
                data: items.map((it, i) => ({
                    expenseId, description: it.description, canonicalName: it.canonicalName,
                    categoryId: remap(maps.category, it.categoryId),
                    childId: remap(maps.child, it.childId),
                    quantity: it.quantity ?? 1, unitPrice: it.unitPrice ?? 0, totalPrice: it.totalPrice,
                    lineDiscount: it.lineDiscount ?? 0, sortOrder: it.sortOrder ?? i,
                    encryptedPayload: it.encryptedPayload, encryptionKeyVersion: it.encryptionKeyVersion,
                })),
            });
        }
        const splits = (exp.categorySplits ?? [])
            .map((sp) => ({ sp, categoryId: remap(maps.category, sp.categoryId) }))
            .filter((x) => !!x.categoryId);
        if (splits.length) {
            await tx.expenseCategorySplit.createMany({
                data: splits.map(({ sp, categoryId }) => ({
                    expenseId, categoryId, amount: sp.amount, percentage: sp.percentage, notes: sp.notes,
                    encryptedPayload: sp.encryptedPayload, encryptionKeyVersion: sp.encryptionKeyVersion,
                })),
            });
        }
        for (const tagId of mappedIds(maps.tag, exp.expenseTags, 'tagId')) {
            await tx.expenseTag.upsert({
                where: { expenseId_tagId: { expenseId, tagId } },
                create: { expenseId, tagId },
                update: { isDeleted: false },
            });
        }
        for (const projectId of mappedIds(maps.project, exp.projectExpenses, 'projectId')) {
            await tx.projectExpense.upsert({
                where: { projectId_expenseId: { projectId, expenseId } },
                create: { projectId, expenseId },
                update: { isDeleted: false },
            });
        }
        const seenChildren = new Set();
        for (const link of (exp.expenseChildren ?? [])) {
            const childId = remap(maps.child, link?.childId);
            if (!childId || seenChildren.has(childId))
                continue;
            seenChildren.add(childId);
            const share = Number(link.share ?? 1);
            if (!Number.isFinite(share) || share <= 0 || share > 1)
                continue;
            await tx.expenseChild.upsert({
                where: { expenseId_childId: { expenseId, childId } },
                create: { expenseId, childId, share },
                update: { share, isDeleted: false },
            });
        }
    }
    async freeExternalRef(tx, kind, accountId, externalRef, clientId) {
        if (!externalRef)
            return null;
        const where = { accountId, externalRef, NOT: { clientId } };
        const taken = kind === 'expense' ? await tx.expense.findFirst({ where }) : await tx.income.findFirst({ where });
        return taken ? null : externalRef;
    }
    async restoreIncomes(tx, accountId, userId, incomes, overwrite, maps) {
        let restored = 0, skipped = 0;
        const errs = [];
        for (const inc of incomes) {
            try {
                const existing = await tx.income.findFirst({ where: { accountId, clientId: inc.clientId } });
                if (existing && !overwrite) {
                    skipped++;
                    continue;
                }
                const data = {
                    userId, accountId, clientId: inc.clientId,
                    categoryId: remap(maps.category, inc.categoryId),
                    amount: inc.amount, currencyCode: inc.currencyCode || 'USD',
                    description: inc.description, notes: inc.notes, date: new Date(inc.date),
                    source: !inc.source || inc.source === 'group' ? 'manual' : inc.source,
                    externalRef: await this.freeExternalRef(tx, 'income', accountId, inc.externalRef, inc.clientId),
                    isDebt: inc.isDebt || false, isDebtRepayment: inc.isDebtRepayment || false,
                    isSplitReceivable: false,
                    debtContactName: inc.debtContactName, debtDueDate: inc.debtDueDate ? new Date(inc.debtDueDate) : null,
                    childBenefitChildId: remap(maps.child, inc.childBenefitChildId),
                    encryptedPayload: inc.encryptedPayload, encryptionKeyVersion: inc.encryptionKeyVersion,
                };
                let incomeId;
                if (existing && overwrite) {
                    await tx.income.update({ where: { id: existing.id }, data });
                    incomeId = existing.id;
                    await tx.incomeTag.updateMany({ where: { incomeId, isDeleted: false }, data: { isDeleted: true } });
                    await tx.projectIncome.updateMany({ where: { incomeId, isDeleted: false }, data: { isDeleted: true } });
                }
                else {
                    incomeId = (await tx.income.create({ data })).id;
                }
                for (const tagId of mappedIds(maps.tag, inc.incomeTags, 'tagId')) {
                    await tx.incomeTag.upsert({
                        where: { incomeId_tagId: { incomeId, tagId } },
                        create: { incomeId, tagId },
                        update: { isDeleted: false },
                    });
                }
                for (const projectId of mappedIds(maps.project, inc.projectIncomes, 'projectId')) {
                    await tx.projectIncome.upsert({
                        where: { projectId_incomeId: { projectId, incomeId } },
                        create: { projectId, incomeId },
                        update: { isDeleted: false },
                    });
                }
                restored++;
            }
            catch (e) {
                errs.push(`income ${inc.clientId}: ${e instanceof Error ? e.message : String(e)}`);
            }
        }
        return { restored, skipped, errs };
    }
    async restoreCurrencyExchanges(tx, accountId, userId, exchanges, overwrite) {
        let restored = 0, skipped = 0;
        const errs = [];
        for (const ex of exchanges) {
            try {
                const existing = await tx.currencyExchange.findFirst({ where: { accountId, clientId: ex.clientId } });
                if (existing && !overwrite) {
                    skipped++;
                    continue;
                }
                const data = {
                    userId, accountId, clientId: ex.clientId,
                    fromCurrency: ex.fromCurrency, toCurrency: ex.toCurrency,
                    fromAmount: ex.fromAmount, toAmount: ex.toAmount, exchangeRate: ex.exchangeRate,
                    date: new Date(ex.date), notes: ex.notes,
                    encryptedPayload: ex.encryptedPayload, encryptionKeyVersion: ex.encryptionKeyVersion,
                };
                if (existing && overwrite) {
                    await tx.currencyExchange.update({ where: { id: existing.id }, data });
                }
                else {
                    await tx.currencyExchange.create({ data });
                }
                restored++;
            }
            catch (e) {
                errs.push(`exchange ${ex.clientId}: ${e instanceof Error ? e.message : String(e)}`);
            }
        }
        return { restored, skipped, errs };
    }
};
exports.BackupsService = BackupsService;
exports.BackupsService = BackupsService = BackupsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], BackupsService);
//# sourceMappingURL=backups.service.js.map