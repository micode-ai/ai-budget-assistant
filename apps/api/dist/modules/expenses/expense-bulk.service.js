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
var ExpenseBulkService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ExpenseBulkService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const expense_cache_util_1 = require("./expense-cache.util");
const expense_category_resolver_util_1 = require("./expense-category-resolver.util");
const merchant_rules_service_1 = require("../merchant-rules/merchant-rules.service");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const child_category_rules_util_1 = require("../children/child-category-rules.util");
const vehicle_cost_rules_util_1 = require("../vehicles/vehicle-cost-rules.util");
const pet_cost_rules_util_1 = require("../pets/pet-cost-rules.util");
let ExpenseBulkService = ExpenseBulkService_1 = class ExpenseBulkService {
    constructor(prisma, cacheService, merchantRules) {
        this.prisma = prisma;
        this.cacheService = cacheService;
        this.merchantRules = merchantRules;
        this.logger = new common_1.Logger(ExpenseBulkService_1.name);
    }
    async bulkUpdate(accountId, dto) {
        const { ids, categoryId, tagIds, isDeleted } = dto;
        const owned = await this.prisma.expense.findMany({
            where: {
                accountId,
                isDeleted: false,
                OR: [{ id: { in: ids } }, { clientId: { in: ids } }],
            },
            select: { id: true, merchant: true },
        });
        const ownedIds = owned.map((e) => e.id);
        if (ownedIds.length === 0)
            return { updated: 0 };
        const now = new Date();
        const updateData = { updatedAt: now };
        if (isDeleted === true) {
            updateData.isDeleted = true;
        }
        else {
            if (categoryId !== undefined) {
                if (categoryId === null) {
                    updateData.categoryId = null;
                }
                else {
                    const resolved = await (0, expense_category_resolver_util_1.resolveExpenseCategoryId)(this.prisma, categoryId, accountId);
                    if (resolved)
                        updateData.categoryId = resolved;
                }
            }
        }
        await this.prisma.$transaction(async (tx) => {
            await tx.expense.updateMany({
                where: { id: { in: ownedIds }, accountId },
                data: updateData,
            });
            if (!isDeleted && tagIds !== undefined && tagIds.length > 0) {
                const validTags = await tx.tag.findMany({
                    where: { accountId, OR: [{ id: { in: tagIds } }, { clientId: { in: tagIds } }] },
                    select: { id: true },
                });
                const validTagIds = validTags.map((t) => t.id);
                const existingLinks = validTagIds.length
                    ? await tx.expenseTag.findMany({
                        where: { expenseId: { in: ownedIds }, tagId: { in: validTagIds } },
                        select: { expenseId: true, tagId: true, isDeleted: true },
                    })
                    : [];
                const linkState = new Map(existingLinks.map((l) => [`${l.expenseId}:${l.tagId}`, l.isDeleted]));
                const added = new Map();
                for (const expenseId of ownedIds) {
                    for (const tagId of validTagIds) {
                        const isDeletedLink = linkState.get(`${expenseId}:${tagId}`);
                        if (isDeletedLink === false)
                            continue;
                        await tx.expenseTag.upsert({
                            where: { expenseId_tagId: { expenseId, tagId } },
                            create: { expenseId, tagId },
                            update: { isDeleted: false },
                        });
                        added.set(tagId, (added.get(tagId) ?? 0) + 1);
                    }
                }
                for (const [tagId, count] of added) {
                    await tx.tag.update({ where: { id: tagId }, data: { usageCount: { increment: count } } });
                }
            }
        });
        await (0, expense_cache_util_1.invalidateExpenseChatCache)(this.cacheService, accountId);
        if (!isDeleted && typeof updateData.categoryId === 'string' && this.merchantRules) {
            const merchants = new Set(owned.map((e) => (e.merchant ?? '').trim().toLowerCase()).filter((m) => m.length > 0));
            for (const merchant of merchants) {
                void this.merchantRules
                    .upsertRule(accountId, merchant, updateData.categoryId)
                    .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ExpenseBulkService.learnMerchantRule'));
            }
        }
        void (0, child_category_rules_util_1.applyChildCategoryRules)(this.prisma, accountId).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ExpenseBulkService.applyChildCategoryRules'));
        void (0, vehicle_cost_rules_util_1.applyVehicleCategoryRules)(this.prisma, accountId).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ExpenseBulkService.applyVehicleCategoryRules'));
        void (0, pet_cost_rules_util_1.applyPetCategoryRules)(this.prisma, accountId).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ExpenseBulkService.applyPetCategoryRules'));
        return { updated: ownedIds.length };
    }
};
exports.ExpenseBulkService = ExpenseBulkService;
exports.ExpenseBulkService = ExpenseBulkService = ExpenseBulkService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(2, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService,
        merchant_rules_service_1.MerchantRulesService])
], ExpenseBulkService);
//# sourceMappingURL=expense-bulk.service.js.map