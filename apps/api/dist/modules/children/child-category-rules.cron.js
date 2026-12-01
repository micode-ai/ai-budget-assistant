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
var ChildCategoryRulesCron_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChildCategoryRulesCron = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const prisma_service_1 = require("../../database/prisma.service");
const child_category_rules_util_1 = require("./child-category-rules.util");
let ChildCategoryRulesCron = ChildCategoryRulesCron_1 = class ChildCategoryRulesCron {
    constructor(prisma) {
        this.prisma = prisma;
        this.logger = new common_1.Logger(ChildCategoryRulesCron_1.name);
    }
    async run() {
        const rows = await this.prisma.child.findMany({
            where: { isDeleted: false, archivedAt: null, NOT: { categoryIds: { isEmpty: true } } },
            select: { accountId: true },
            distinct: ['accountId'],
        });
        let attributed = 0;
        for (const { accountId } of rows) {
            try {
                attributed += (await (0, child_category_rules_util_1.applyChildCategoryRules)(this.prisma, accountId)).attributed;
            }
            catch (e) {
                this.logger.warn(`child category rules failed for an account: ${e.message}`);
            }
        }
        this.logger.log(`child category rules: ${rows.length} accounts, ${attributed} expenses attributed`);
    }
};
exports.ChildCategoryRulesCron = ChildCategoryRulesCron;
__decorate([
    (0, schedule_1.Cron)('30 4 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], ChildCategoryRulesCron.prototype, "run", null);
exports.ChildCategoryRulesCron = ChildCategoryRulesCron = ChildCategoryRulesCron_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], ChildCategoryRulesCron);
//# sourceMappingURL=child-category-rules.cron.js.map