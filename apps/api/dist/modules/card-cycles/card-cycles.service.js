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
exports.CardCyclesService = void 0;
exports.ymd = ymd;
exports.resolveDue = resolveDue;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const card_cycle_1 = require("../../common/utils/card-cycle");
function ymd(d) {
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${m}-${day}`;
}
function resolveDue(today, statementDay, dueDay) {
    const closed = (0, card_cycle_1.lastClosedCycle)(today, statementDay);
    const closedDue = (0, card_cycle_1.nextDueDate)(closed.end, dueDay);
    if ((0, card_cycle_1.daysUntil)(today, closedDue) >= 0)
        return { due: closedDue, closed, closedIsPayable: true };
    const cur = (0, card_cycle_1.currentCycle)(today, statementDay);
    return { due: (0, card_cycle_1.nextDueDate)(cur.end, dueDay), closed, closedIsPayable: false };
}
let CardCyclesService = class CardCyclesService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async spentBetween(accountId, currencyCode, start, end) {
        const agg = await this.prisma.expense.aggregate({
            where: {
                accountId,
                currencyCode,
                isDeleted: false,
                isPlanned: false,
                isSplitReceivable: false,
                date: { gte: start, lte: end },
            },
            _sum: { amount: true },
        });
        return Number(agg._sum.amount ?? 0);
    }
    async buildSummary(setting, today = new Date()) {
        const cur = (0, card_cycle_1.currentCycle)(today, setting.statementDay);
        const { due, closed, closedIsPayable } = resolveDue(today, setting.statementDay, setting.dueDay);
        const [spent, statementAmount] = await Promise.all([
            this.spentBetween(setting.accountId, setting.currencyCode, cur.start, cur.end),
            closedIsPayable
                ? this.spentBetween(setting.accountId, setting.currencyCode, closed.start, closed.end)
                : Promise.resolve(null),
        ]);
        const limit = setting.creditLimit == null ? null : Number(setting.creditLimit);
        return {
            accountId: setting.accountId,
            currencyCode: setting.currencyCode,
            statementDay: setting.statementDay,
            dueDay: setting.dueDay,
            creditLimit: limit,
            cycleStart: ymd(cur.start),
            cycleEnd: ymd(cur.end),
            spent,
            utilisation: limit && limit > 0 ? spent / limit : null,
            dueDate: ymd(due),
            daysToDue: (0, card_cycle_1.daysUntil)(today, due),
            statementAmount,
        };
    }
    async list(accountId) {
        const setting = await this.prisma.cardCycleSetting.findUnique({ where: { accountId } });
        return setting ? [await this.buildSummary(setting)] : [];
    }
    async upsert(accountId, _userId, dto) {
        const data = {
            currencyCode: dto.currencyCode.toUpperCase(),
            statementDay: dto.statementDay,
            dueDay: dto.dueDay,
            creditLimit: dto.creditLimit ?? null,
            lastRemindedDueDate: null,
        };
        const setting = await this.prisma.cardCycleSetting.upsert({
            where: { accountId },
            create: { accountId, ...data },
            update: data,
        });
        return this.buildSummary(setting);
    }
    async remove(accountId) {
        await this.prisma.cardCycleSetting.deleteMany({ where: { accountId } });
        return { success: true };
    }
};
exports.CardCyclesService = CardCyclesService;
exports.CardCyclesService = CardCyclesService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], CardCyclesService);
//# sourceMappingURL=card-cycles.service.js.map