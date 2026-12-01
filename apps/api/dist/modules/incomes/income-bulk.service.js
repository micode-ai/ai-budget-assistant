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
exports.IncomeBulkService = void 0;
const common_1 = require("@nestjs/common");
const user_context_builder_service_1 = require("../ai/services/user-context-builder.service");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const expense_category_resolver_util_1 = require("../expenses/expense-category-resolver.util");
let IncomeBulkService = class IncomeBulkService {
    constructor(prisma, cacheService) {
        this.prisma = prisma;
        this.cacheService = cacheService;
    }
    async bulkUpdate(accountId, dto) {
        const { ids, categoryId } = dto;
        const owned = await this.prisma.income.findMany({
            where: {
                accountId,
                isDeleted: false,
                OR: [{ id: { in: ids } }, { clientId: { in: ids } }],
            },
            select: { id: true },
        });
        const ownedIds = owned.map((i) => i.id);
        if (ownedIds.length === 0)
            return { updated: 0 };
        const now = new Date();
        const updateData = { updatedAt: now };
        if (categoryId !== undefined) {
            if (categoryId === null) {
                updateData.categoryId = null;
            }
            else {
                const resolved = await (0, expense_category_resolver_util_1.resolveExpenseCategoryId)(this.prisma, categoryId, accountId, 'income');
                if (resolved)
                    updateData.categoryId = resolved;
            }
        }
        await this.prisma.income.updateMany({
            where: { id: { in: ownedIds }, accountId },
            data: updateData,
        });
        await this.cacheService.del((0, user_context_builder_service_1.ucKey)(accountId));
        return { updated: ownedIds.length };
    }
};
exports.IncomeBulkService = IncomeBulkService;
exports.IncomeBulkService = IncomeBulkService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService])
], IncomeBulkService);
//# sourceMappingURL=income-bulk.service.js.map