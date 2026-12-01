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
var ProductRulesService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProductRulesService = void 0;
exports.normalizeProductName = normalizeProductName;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
function normalizeProductName(name) {
    return (name ?? '')
        .toLowerCase()
        .replace(/ł/g, 'l')
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^\p{L}\p{N}]/gu, '');
}
let ProductRulesService = ProductRulesService_1 = class ProductRulesService {
    constructor(prisma) {
        this.prisma = prisma;
        this.logger = new common_1.Logger(ProductRulesService_1.name);
    }
    async getRulesMap(accountId) {
        const rules = await this.prisma.productCategoryRule.findMany({
            where: { accountId },
            select: { canonicalNameNormalized: true, categoryId: true },
        });
        return new Map(rules.map((r) => [r.canonicalNameNormalized, r.categoryId]));
    }
    async upsertRules(accountId, rules) {
        for (const rule of rules) {
            const canonicalNameNormalized = normalizeProductName(rule.ruleKey ?? '');
            if (!canonicalNameNormalized || !rule.categoryId)
                continue;
            try {
                await this.prisma.productCategoryRule.upsert({
                    where: { accountId_canonicalNameNormalized: { accountId, canonicalNameNormalized } },
                    create: { accountId, canonicalNameNormalized, categoryId: rule.categoryId },
                    update: { categoryId: rule.categoryId },
                });
            }
            catch (error) {
                this.logger.warn(`[ProductRules] upsert skipped for "${canonicalNameNormalized}": ${error}`);
            }
        }
    }
    async forgetRules(accountId, rules) {
        for (const rule of rules) {
            const canonicalNameNormalized = normalizeProductName(rule.ruleKey ?? '');
            if (!canonicalNameNormalized || !rule.categoryId)
                continue;
            try {
                await this.prisma.productCategoryRule.deleteMany({
                    where: { accountId, canonicalNameNormalized, categoryId: rule.categoryId },
                });
            }
            catch (error) {
                this.logger.warn(`[ProductRules] forget skipped for "${canonicalNameNormalized}": ${error}`);
            }
        }
    }
};
exports.ProductRulesService = ProductRulesService;
exports.ProductRulesService = ProductRulesService = ProductRulesService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], ProductRulesService);
//# sourceMappingURL=product-rules.service.js.map