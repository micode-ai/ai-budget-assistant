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
var GroupBudgetMirrorCron_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.GroupBudgetMirrorCron = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const prisma_service_1 = require("../../database/prisma.service");
const paginate_1 = require("../../common/utils/paginate");
const group_budget_mirror_service_1 = require("./group-budget-mirror.service");
const BATCH_SIZE = 500;
let GroupBudgetMirrorCron = GroupBudgetMirrorCron_1 = class GroupBudgetMirrorCron {
    constructor(prisma, mirror) {
        this.prisma = prisma;
        this.mirror = mirror;
        this.logger = new common_1.Logger(GroupBudgetMirrorCron_1.name);
    }
    async handleSweep() {
        return this.run();
    }
    async run() {
        const result = { scanned: 0, active: 0, paused: 0, failed: 0 };
        const pages = (0, paginate_1.paginateById)((cursor) => this.prisma.expenseGroupMember.findMany({
            where: { budgetMirrorFrom: { not: null }, removedAt: null, userId: { not: null } },
            select: { id: true },
            take: BATCH_SIZE,
            orderBy: { id: 'asc' },
            ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        }), BATCH_SIZE);
        for await (const members of pages) {
            for (const m of members) {
                result.scanned++;
                try {
                    const status = await this.mirror.reconcileMember(m.id);
                    if (status === 'active')
                        result.active++;
                    else if (status === 'paused')
                        result.paused++;
                }
                catch (e) {
                    result.failed++;
                    this.logger.warn(`budget mirror sweep failed for member ${m.id}`, e);
                }
            }
        }
        this.logger.log(`budget mirror sweep: ${result.scanned} members, ${result.active} active, ${result.paused} paused, ${result.failed} failed`);
        return result;
    }
};
exports.GroupBudgetMirrorCron = GroupBudgetMirrorCron;
__decorate([
    (0, schedule_1.Cron)('30 3 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], GroupBudgetMirrorCron.prototype, "handleSweep", null);
exports.GroupBudgetMirrorCron = GroupBudgetMirrorCron = GroupBudgetMirrorCron_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        group_budget_mirror_service_1.GroupBudgetMirrorService])
], GroupBudgetMirrorCron);
//# sourceMappingURL=group-budget-mirror.cron.js.map