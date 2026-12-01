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
exports.ChildProductRulesService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const product_rules_service_1 = require("../merchant-rules/product-rules.service");
let ChildProductRulesService = class ChildProductRulesService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async learn(accountId, productName, childId) {
        const productKey = (0, product_rules_service_1.normalizeProductName)(productName ?? '');
        if (!productKey || !childId)
            return;
        await this.prisma.productChildRule.upsert({
            where: { accountId_productKey: { accountId, productKey } },
            create: { accountId, productKey, childId },
            update: { childId },
        });
    }
    async suggest(accountId, names) {
        const keys = Array.from(new Set(names.map((n) => (0, product_rules_service_1.normalizeProductName)(n ?? '')).filter((k) => k.length > 0)));
        if (keys.length === 0)
            return {};
        const rules = await this.prisma.productChildRule.findMany({
            where: { accountId, productKey: { in: keys }, child: { isDeleted: false, archivedAt: null } },
            select: { productKey: true, childId: true },
        });
        const out = {};
        for (const r of rules)
            out[r.productKey] = r.childId;
        return out;
    }
};
exports.ChildProductRulesService = ChildProductRulesService;
exports.ChildProductRulesService = ChildProductRulesService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], ChildProductRulesService);
//# sourceMappingURL=child-product-rules.service.js.map