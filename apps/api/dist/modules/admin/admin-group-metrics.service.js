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
exports.AdminGroupMetricsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const DAY_MS = 86_400_000;
let AdminGroupMetricsService = class AdminGroupMetricsService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async getGroupMetrics(days) {
        const now = new Date();
        const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
        const since = new Date(todayStart.getTime() - (days - 1) * DAY_MS);
        const guestVia = { in: ['guest', 'guest_linked'] };
        const [groupsCreated, activeGroups, archivedGroups, membersTotal, guestMembers, guestsLinked, appUsersJoinedViaLink, createdRows, guestRows, linkedRows,] = await Promise.all([
            this.prisma.expenseGroup.count(),
            this.prisma.expenseGroup.count({
                where: {
                    status: 'active',
                    OR: [{ expenses: { some: { createdAt: { gte: since } } } }, { settlements: { some: { createdAt: { gte: since } } } }],
                },
            }),
            this.prisma.expenseGroup.count({ where: { status: 'archived' } }),
            this.prisma.expenseGroupMember.count({ where: { removedAt: null } }),
            this.prisma.expenseGroupMember.count({ where: { joinedVia: guestVia } }),
            this.prisma.expenseGroupMember.count({ where: { linkedAt: { not: null } } }),
            this.prisma.expenseGroupMember.count({ where: { joinedVia: 'app_link' } }),
            this.prisma.expenseGroup.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true } }),
            this.prisma.expenseGroupMember.findMany({
                where: { joinedVia: guestVia, createdAt: { gte: since } },
                select: { createdAt: true },
            }),
            this.prisma.expenseGroupMember.findMany({ where: { linkedAt: { gte: since } }, select: { linkedAt: true } }),
        ]);
        const bucket = (dates) => {
            const m = new Map();
            for (const d of dates) {
                if (!d)
                    continue;
                const k = d.toISOString().slice(0, 10);
                m.set(k, (m.get(k) ?? 0) + 1);
            }
            return m;
        };
        const created = bucket(createdRows.map((r) => r.createdAt));
        const joined = bucket(guestRows.map((r) => r.createdAt));
        const linked = bucket(linkedRows.map((r) => r.linkedAt));
        const daily = [];
        for (let t = since.getTime(); t <= todayStart.getTime(); t += DAY_MS) {
            const date = new Date(t).toISOString().slice(0, 10);
            daily.push({
                date,
                groupsCreated: created.get(date) ?? 0,
                guestsJoined: joined.get(date) ?? 0,
                guestsLinked: linked.get(date) ?? 0,
            });
        }
        return {
            windowDays: days,
            totals: { groupsCreated, activeGroups, archivedGroups, membersTotal, guestMembers, guestsLinked, appUsersJoinedViaLink },
            daily,
        };
    }
};
exports.AdminGroupMetricsService = AdminGroupMetricsService;
exports.AdminGroupMetricsService = AdminGroupMetricsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], AdminGroupMetricsService);
//# sourceMappingURL=admin-group-metrics.service.js.map