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
exports.ShoppingListTemplateService = exports.MAX_SHOPPING_LIST_TEMPLATES = void 0;
const common_1 = require("@nestjs/common");
const crypto_1 = require("crypto");
const prisma_service_1 = require("../../database/prisma.service");
const product_rules_service_1 = require("../merchant-rules/product-rules.service");
const shopping_list_util_1 = require("./shopping-list.util");
exports.MAX_SHOPPING_LIST_TEMPLATES = 20;
function toTemplateItem(row) {
    return {
        id: row.id,
        templateId: row.templateId,
        canonicalName: row.canonicalName ?? null,
        rawLabel: row.rawLabel,
        sortOrder: row.sortOrder,
    };
}
function toTemplate(row) {
    return {
        id: row.id,
        accountId: row.accountId,
        name: row.name,
        sortOrder: row.sortOrder,
        createdByUserId: row.createdByUserId,
        items: (row.items ?? []).map(toTemplateItem),
    };
}
let ShoppingListTemplateService = class ShoppingListTemplateService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async list(accountId) {
        const rows = await this.prisma.shoppingListTemplate.findMany({
            where: { accountId },
            orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
            include: { items: { orderBy: { sortOrder: 'asc' } } },
        });
        return rows.map(toTemplate);
    }
    async create(accountId, userId, dto) {
        const count = await this.prisma.shoppingListTemplate.count({ where: { accountId } });
        if (count >= exports.MAX_SHOPPING_LIST_TEMPLATES) {
            throw new common_1.BadRequestException(`You can save at most ${exports.MAX_SHOPPING_LIST_TEMPLATES} templates`);
        }
        const name = dto.name.trim();
        if (!name)
            throw new common_1.BadRequestException('Template name is required');
        const cleanedItems = (dto.items ?? [])
            .map((it) => ({
            rawLabel: (it.rawLabel ?? '').trim().slice(0, 120),
            canonicalName: it.canonicalName?.trim() || null,
        }))
            .filter((it) => it.rawLabel.length > 0);
        if (cleanedItems.length === 0) {
            throw new common_1.BadRequestException('A template needs at least one item');
        }
        const created = await this.prisma.shoppingListTemplate.create({
            data: {
                accountId,
                name,
                createdByUserId: userId,
                sortOrder: count,
                items: {
                    create: cleanedItems.map((it, i) => ({
                        rawLabel: it.rawLabel,
                        canonicalName: it.canonicalName,
                        sortOrder: i,
                    })),
                },
            },
            include: { items: { orderBy: { sortOrder: 'asc' } } },
        });
        return toTemplate(created);
    }
    async resolveTemplate(accountId, id) {
        const template = await this.prisma.shoppingListTemplate.findFirst({
            where: { accountId, id },
        });
        if (!template)
            throw new common_1.NotFoundException('Template not found');
        return template;
    }
    async rename(accountId, id, dto) {
        await this.resolveTemplate(accountId, id);
        const name = dto.name.trim();
        if (!name)
            throw new common_1.BadRequestException('Template name is required');
        const updated = await this.prisma.shoppingListTemplate.update({
            where: { id },
            data: { name },
            include: { items: { orderBy: { sortOrder: 'asc' } } },
        });
        return toTemplate(updated);
    }
    async remove(accountId, id) {
        await this.resolveTemplate(accountId, id);
        await this.prisma.shoppingListTemplate.delete({ where: { id } });
    }
    async apply(accountId, userId, id, listId) {
        const template = await this.prisma.shoppingListTemplate.findFirst({
            where: { accountId, id },
            include: { items: { orderBy: { sortOrder: 'asc' } } },
        });
        if (!template)
            throw new common_1.NotFoundException('Template not found');
        const list = await (0, shopping_list_util_1.resolveShoppingList)(this.prisma, accountId, listId);
        if (!list)
            throw new common_1.NotFoundException('List not found');
        const existing = await this.prisma.shoppingListItem.findMany({
            where: { accountId, shoppingListId: list.id, isDeleted: false },
            select: { rawLabel: true, canonicalName: true },
        });
        const existingKeys = new Set(existing
            .map((it) => (0, product_rules_service_1.normalizeProductName)(it.canonicalName?.trim() || it.rawLabel?.trim() || ''))
            .filter((k) => k.length > 0));
        const addedLabels = [];
        const skippedLabels = [];
        for (const item of template.items) {
            const label = item.canonicalName?.trim() || item.rawLabel.trim();
            const key = (0, product_rules_service_1.normalizeProductName)(label);
            if (key.length > 0 && existingKeys.has(key)) {
                skippedLabels.push(item.rawLabel);
                continue;
            }
            await this.prisma.shoppingListItem.create({
                data: {
                    accountId,
                    shoppingListId: list.id,
                    clientId: (0, crypto_1.randomUUID)(),
                    canonicalName: item.canonicalName ?? null,
                    rawLabel: item.rawLabel,
                    quantity: 1,
                    addedByUserId: userId,
                },
            });
            if (key.length > 0)
                existingKeys.add(key);
            addedLabels.push(item.rawLabel);
        }
        return { listId: list.id, listName: list.name, addedLabels, skippedLabels };
    }
};
exports.ShoppingListTemplateService = ShoppingListTemplateService;
exports.ShoppingListTemplateService = ShoppingListTemplateService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], ShoppingListTemplateService);
//# sourceMappingURL=shopping-list-template.service.js.map