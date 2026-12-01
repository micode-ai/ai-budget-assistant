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
exports.ShoppingListService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const crypto_1 = require("crypto");
const prisma_service_1 = require("../../database/prisma.service");
const restock_predictor_1 = require("./restock-predictor");
const deal_detector_1 = require("./deal-detector");
const product_rules_service_1 = require("../merchant-rules/product-rules.service");
const shopping_list_util_1 = require("./shopping-list.util");
function isP2002(e) {
    return e instanceof client_1.Prisma.PrismaClientKnownRequestError && e.code === 'P2002';
}
function toItem(row) {
    return {
        id: row.id, shoppingListId: row.shoppingListId, clientId: row.clientId,
        canonicalName: row.canonicalName ?? null, rawLabel: row.rawLabel,
        quantity: Number(row.quantity),
        unitPrice: row.unitPrice == null ? null : Number(row.unitPrice),
        note: row.note ?? null,
        isChecked: row.isChecked, addedByUserId: row.addedByUserId, sortOrder: row.sortOrder,
    };
}
function toList(row) {
    return {
        id: row.id, accountId: row.accountId, clientId: row.clientId, name: row.name,
        isDefault: row.isDefault, isArchived: row.isArchived, sortOrder: row.sortOrder,
        createdByUserId: row.createdByUserId,
        items: (row.items ?? []).map(toItem),
    };
}
let ShoppingListService = class ShoppingListService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async getLists(accountId, userId) {
        const itemsInclude = { where: { isDeleted: false }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] };
        let lists = await this.prisma.shoppingList.findMany({
            where: { accountId, isDeleted: false },
            orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
            include: { items: itemsInclude },
        });
        if (lists.length === 0) {
            const defaultClientId = `default-${accountId}`;
            try {
                const upserted = await this.prisma.shoppingList.upsert({
                    where: { accountId_clientId: { accountId, clientId: defaultClientId } },
                    create: { accountId, clientId: defaultClientId, name: 'My List', isDefault: true, createdByUserId: userId },
                    update: { isArchived: false, isDeleted: false },
                    include: { items: itemsInclude },
                });
                lists = [...lists.filter((l) => l.id !== upserted.id), upserted];
            }
            catch (e) {
                if (!isP2002(e))
                    throw e;
                const row = await this.prisma.shoppingList.findUnique({
                    where: { accountId_clientId: { accountId, clientId: defaultClientId } },
                    include: { items: itemsInclude },
                });
                if (row)
                    lists = [...lists.filter((l) => l.id !== row.id), row];
            }
        }
        return lists.map(toList);
    }
    async createList(accountId, userId, dto) {
        const existing = await this.prisma.shoppingList.findUnique({
            where: { accountId_clientId: { accountId, clientId: dto.clientId } },
            include: { items: { where: { isDeleted: false } } },
        });
        if (existing)
            return toList(existing);
        try {
            const created = await this.prisma.shoppingList.create({
                data: { accountId, clientId: dto.clientId, name: dto.name, createdByUserId: userId },
                include: { items: true },
            });
            return toList(created);
        }
        catch (e) {
            if (isP2002(e)) {
                const row = await this.prisma.shoppingList.findUnique({ where: { accountId_clientId: { accountId, clientId: dto.clientId } }, include: { items: true } });
                if (row)
                    return toList(row);
            }
            throw e;
        }
    }
    async resolveList(accountId, idOrClientId) {
        return (0, shopping_list_util_1.resolveShoppingList)(this.prisma, accountId, idOrClientId);
    }
    async resolveItem(accountId, idOrClientId) {
        return this.prisma.shoppingListItem.findFirst({
            where: { accountId, isDeleted: false, OR: [{ id: idOrClientId }, { clientId: idOrClientId }] },
        });
    }
    async updateList(accountId, id, dto) {
        const list = await this.resolveList(accountId, id);
        if (!list)
            throw new common_1.NotFoundException('List not found');
        const updated = await this.prisma.shoppingList.update({
            where: { id: list.id },
            data: { name: dto.name, isArchived: dto.isArchived, sortOrder: dto.sortOrder, syncVersion: { increment: 1 } },
            include: { items: { where: { isDeleted: false } } },
        });
        return toList(updated);
    }
    async deleteList(accountId, id) {
        const list = await this.resolveList(accountId, id);
        if (!list)
            throw new common_1.NotFoundException('List not found');
        await this.prisma.$transaction([
            this.prisma.shoppingList.update({ where: { id: list.id }, data: { isDeleted: true, syncVersion: { increment: 1 } } }),
            this.prisma.shoppingListItem.updateMany({ where: { accountId, shoppingListId: list.id, isDeleted: false }, data: { isDeleted: true, syncVersion: { increment: 1 } } }),
        ]);
    }
    async createGuestLink(accountId, id) {
        const list = await this.resolveList(accountId, id);
        if (!list)
            throw new common_1.NotFoundException('List not found');
        if (list.guestToken) {
            return { token: list.guestToken, url: (0, shopping_list_util_1.buildGuestListUrl)(list.guestToken) };
        }
        const token = (0, crypto_1.randomBytes)(16).toString('hex');
        await this.prisma.shoppingList.update({ where: { id: list.id }, data: { guestToken: token } });
        return { token, url: (0, shopping_list_util_1.buildGuestListUrl)(token) };
    }
    async revokeGuestLink(accountId, id) {
        const list = await this.resolveList(accountId, id);
        if (!list)
            throw new common_1.NotFoundException('List not found');
        if (!list.guestToken)
            return;
        await this.prisma.shoppingList.update({ where: { id: list.id }, data: { guestToken: null } });
    }
    async addItem(accountId, userId, listId, dto) {
        const list = await this.resolveList(accountId, listId);
        if (!list)
            throw new common_1.NotFoundException('List not found');
        const existing = await this.prisma.shoppingListItem.findUnique({ where: { accountId_clientId: { accountId, clientId: dto.clientId } } });
        if (existing) {
            if (existing.isDeleted) {
                const revived = await this.prisma.shoppingListItem.update({ where: { id: existing.id }, data: { isDeleted: false, syncVersion: { increment: 1 } } });
                return toItem(revived);
            }
            return toItem(existing);
        }
        try {
            const created = await this.prisma.shoppingListItem.create({
                data: {
                    accountId, shoppingListId: list.id, clientId: dto.clientId,
                    canonicalName: dto.canonicalName ?? null, rawLabel: dto.rawLabel,
                    quantity: dto.quantity ?? 1, unitPrice: dto.unitPrice ?? null,
                    note: dto.note ?? null, addedByUserId: userId,
                },
            });
            return toItem(created);
        }
        catch (e) {
            if (isP2002(e)) {
                const row = await this.prisma.shoppingListItem.findUnique({ where: { accountId_clientId: { accountId, clientId: dto.clientId } } });
                if (row)
                    return toItem(row);
            }
            throw e;
        }
    }
    async addItemsByName(accountId, userId, names) {
        const cleaned = names
            .map((n) => (typeof n === 'string' ? n.trim() : ''))
            .filter((n) => n.length > 0)
            .map((n) => n.slice(0, 120));
        if (cleaned.length === 0) {
            throw new common_1.NotFoundException('No items to add');
        }
        const list = await this.resolveOrCreateDefaultForAdd(accountId, userId);
        const addedLabels = [];
        for (const rawLabel of cleaned) {
            await this.prisma.shoppingListItem.create({
                data: {
                    accountId,
                    shoppingListId: list.id,
                    clientId: (0, crypto_1.randomUUID)(),
                    canonicalName: null,
                    rawLabel,
                    quantity: 1,
                    addedByUserId: userId,
                },
            });
            addedLabels.push(rawLabel);
        }
        return { listId: list.id, listName: list.name, addedLabels };
    }
    async removeItemsByName(accountId, names) {
        const cleaned = names
            .map((n) => (typeof n === 'string' ? n.trim() : ''))
            .filter((n) => n.length > 0)
            .map((n) => n.slice(0, 120));
        if (cleaned.length === 0) {
            return { removedLabels: [], notFoundLabels: [] };
        }
        const candidates = await this.prisma.shoppingListItem.findMany({
            where: {
                accountId,
                isDeleted: false,
                isChecked: false,
                shoppingList: { isArchived: false, isDeleted: false },
            },
            select: { id: true, rawLabel: true, canonicalName: true },
        });
        const consumed = new Set();
        const removedLabels = [];
        const notFoundLabels = [];
        for (const name of cleaned) {
            const needle = name.toLowerCase();
            const match = candidates.find((it) => !consumed.has(it.id) &&
                (it.rawLabel.toLowerCase() === needle || (it.canonicalName ?? '').toLowerCase() === needle));
            if (!match) {
                notFoundLabels.push(name);
                continue;
            }
            consumed.add(match.id);
            await this.prisma.shoppingListItem.update({
                where: { id: match.id },
                data: { isDeleted: true, syncVersion: { increment: 1 } },
            });
            removedLabels.push(name);
        }
        return { removedLabels, notFoundLabels };
    }
    async reconcileWithReceipt(accountId, lines) {
        const rawLines = (lines ?? [])
            .map((line) => ({
            rawCanonical: line.canonicalName?.trim() || undefined,
            description: line.description?.trim() || '',
        }))
            .filter((line) => !!(line.rawCanonical || line.description));
        if (rawLines.length === 0)
            return { checkedLabels: [] };
        const aliases = await this.prisma.productAlias.findMany({
            where: { accountId },
            select: { rawName: true, canonicalName: true },
        });
        const aliasMap = new Map(aliases.map((a) => [a.rawName, a.canonicalName]));
        const receiptKeys = new Set();
        for (const line of rawLines) {
            const resolved = line.rawCanonical ? aliasMap.get(line.rawCanonical) ?? line.rawCanonical : undefined;
            if (resolved === '__ignored__')
                continue;
            const label = resolved || line.description;
            const key = (0, product_rules_service_1.normalizeProductName)(label);
            if (key)
                receiptKeys.add(key);
        }
        if (receiptKeys.size === 0)
            return { checkedLabels: [] };
        const candidates = await this.prisma.shoppingListItem.findMany({
            where: {
                accountId,
                isDeleted: false,
                isChecked: false,
                shoppingList: { isArchived: false, isDeleted: false },
            },
            select: { id: true, rawLabel: true, canonicalName: true },
        });
        const matched = candidates.filter((it) => {
            const label = it.canonicalName?.trim() || it.rawLabel?.trim() || '';
            const key = (0, product_rules_service_1.normalizeProductName)(label);
            return key.length > 0 && receiptKeys.has(key);
        });
        if (matched.length === 0)
            return { checkedLabels: [] };
        await this.prisma.shoppingListItem.updateMany({
            where: { id: { in: matched.map((m) => m.id) } },
            data: { isChecked: true, syncVersion: { increment: 1 } },
        });
        return { checkedLabels: matched.map((m) => m.rawLabel) };
    }
    async resolveOrCreateDefaultForAdd(accountId, userId) {
        const existing = await this.prisma.shoppingList.findFirst({
            where: { accountId, isDeleted: false, isArchived: false },
            orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        });
        if (existing)
            return existing;
        const defaultClientId = `default-${accountId}`;
        try {
            return await this.prisma.shoppingList.upsert({
                where: { accountId_clientId: { accountId, clientId: defaultClientId } },
                create: { accountId, clientId: defaultClientId, name: 'My List', isDefault: true, createdByUserId: userId },
                update: { isArchived: false, isDeleted: false },
            });
        }
        catch (e) {
            if (!isP2002(e))
                throw e;
            const row = await this.prisma.shoppingList.findUnique({
                where: { accountId_clientId: { accountId, clientId: defaultClientId } },
            });
            if (row)
                return row;
            throw e;
        }
    }
    async updateItem(accountId, itemId, dto) {
        const item = await this.resolveItem(accountId, itemId);
        if (!item)
            throw new common_1.NotFoundException('Item not found');
        const updated = await this.prisma.shoppingListItem.update({
            where: { id: item.id },
            data: {
                isChecked: dto.isChecked, quantity: dto.quantity, unitPrice: dto.unitPrice, rawLabel: dto.rawLabel,
                note: dto.note, sortOrder: dto.sortOrder, syncVersion: { increment: 1 },
            },
        });
        return toItem(updated);
    }
    async deleteItem(accountId, itemId) {
        const item = await this.resolveItem(accountId, itemId);
        if (!item)
            throw new common_1.NotFoundException('Item not found');
        await this.prisma.shoppingListItem.update({ where: { id: item.id }, data: { isDeleted: true, syncVersion: { increment: 1 } } });
    }
    async clearChecked(accountId, listId) {
        const list = await this.resolveList(accountId, listId);
        if (!list)
            return { cleared: 0 };
        const res = await this.prisma.shoppingListItem.updateMany({
            where: { accountId, shoppingListId: list.id, isChecked: true, isDeleted: false },
            data: { isDeleted: true, syncVersion: { increment: 1 } },
        });
        return { cleared: res.count };
    }
    async getRestockSuggestions(accountId) {
        const aliases = await this.prisma.productAlias.findMany({ where: { accountId }, select: { rawName: true, canonicalName: true } });
        const aliasMap = new Map(aliases.map((a) => [a.rawName, a.canonicalName]));
        const items = await this.prisma.expenseItem.findMany({
            where: { expense: { accountId, isDeleted: false }, canonicalName: { not: null }, isDeleted: false },
            select: { canonicalName: true, expense: { select: { date: true } } },
        });
        const byProduct = new Map();
        for (const it of items) {
            const resolved = aliasMap.get(it.canonicalName) ?? it.canonicalName;
            if (resolved === '__ignored__')
                continue;
            const arr = byProduct.get(resolved) ?? [];
            arr.push(it.expense.date);
            byProduct.set(resolved, arr);
        }
        const onList = await this.prisma.shoppingListItem.findMany({
            where: { accountId, isDeleted: false, canonicalName: { not: null } },
            select: { canonicalName: true },
        });
        const listed = new Set(onList.map((i) => i.canonicalName));
        return (0, restock_predictor_1.predictRestock)(byProduct)
            .filter((s) => s.dueInDays <= 0 && !listed.has(s.canonicalName));
    }
    async getPriceHint(accountId, name) {
        const account = await this.prisma.account.findUnique({ where: { id: accountId }, select: { currencyCode: true } });
        if (!account)
            return null;
        const aliases = await this.prisma.productAlias.findMany({
            where: { accountId, canonicalName: name },
            select: { rawName: true },
        });
        const names = [name, ...aliases.map((a) => a.rawName)];
        const row = await this.prisma.expenseItem.findFirst({
            where: {
                canonicalName: { in: names },
                isDeleted: false,
                encryptedPayload: null,
                totalPrice: { gt: 0 },
                expense: { accountId, isDeleted: false, currencyCode: account.currencyCode },
            },
            orderBy: [{ expense: { date: 'desc' } }, { createdAt: 'desc' }],
            select: { unitPrice: true, quantity: true, totalPrice: true, expense: { select: { date: true, merchant: true } } },
        });
        if (!row)
            return null;
        const q = Number(row.quantity);
        const perUnit = q > 1 ? Number(row.totalPrice) / q : Number(row.unitPrice) || Number(row.totalPrice);
        if (!(perUnit > 0))
            return null;
        return {
            unitPrice: Math.round(perUnit * 100) / 100,
            merchant: row.expense.merchant ?? null,
            date: row.expense.date.toISOString().slice(0, 10),
        };
    }
    async getDeals(accountId) {
        const aliases = await this.prisma.productAlias.findMany({ where: { accountId }, select: { rawName: true, canonicalName: true } });
        const aliasMap = new Map(aliases.map((a) => [a.rawName, a.canonicalName]));
        const items = await this.prisma.expenseItem.findMany({
            where: { expense: { accountId, isDeleted: false }, canonicalName: { not: null }, isDeleted: false },
            select: { canonicalName: true, unitPrice: true, quantity: true, totalPrice: true, expense: { select: { date: true, merchant: true, currencyCode: true } } },
        });
        const rows = [];
        for (const it of items) {
            const resolved = aliasMap.get(it.canonicalName) ?? it.canonicalName;
            if (resolved === '__ignored__')
                continue;
            const q = Number(it.quantity);
            rows.push({
                resolvedName: resolved,
                date: it.expense.date,
                unitPrice: q > 1 ? Number(it.totalPrice) / q : Number(it.unitPrice),
                merchant: it.expense.merchant ?? 'Unknown',
                currency: it.expense.currencyCode ?? 'PLN',
            });
        }
        const onList = await this.prisma.shoppingListItem.findMany({
            where: { accountId, isDeleted: false, canonicalName: { not: null } },
            select: { canonicalName: true },
        });
        const listed = new Set(onList.map((i) => i.canonicalName));
        return (0, deal_detector_1.detectDeals)(rows).filter((deal) => !listed.has(deal.canonicalName));
    }
};
exports.ShoppingListService = ShoppingListService;
exports.ShoppingListService = ShoppingListService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], ShoppingListService);
//# sourceMappingURL=shopping-list.service.js.map