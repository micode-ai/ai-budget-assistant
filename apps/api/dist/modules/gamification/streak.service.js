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
exports.StreakService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
let StreakService = class StreakService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async getStreak(accountId, userId) {
        return this.prisma.userStreak.findUnique({
            where: {
                userId_accountId_streakType: {
                    userId,
                    accountId,
                    streakType: 'daily_tracking',
                },
            },
        });
    }
    async updateStreak(accountId, userId, userTimezone) {
        const now = new Date();
        const todayStr = now.toLocaleDateString('en-CA', { timeZone: userTimezone || 'UTC' });
        const today = new Date(todayStr);
        const yesterdayDate = new Date(today);
        yesterdayDate.setDate(yesterdayDate.getDate() - 1);
        const existing = await this.prisma.userStreak.findUnique({
            where: {
                userId_accountId_streakType: {
                    userId,
                    accountId,
                    streakType: 'daily_tracking',
                },
            },
        });
        if (!existing) {
            const created = await this.prisma.userStreak.create({
                data: {
                    userId,
                    accountId,
                    streakType: 'daily_tracking',
                    currentStreak: 1,
                    longestStreak: 1,
                    lastActivityDate: today,
                    streakStartDate: today,
                },
            });
            return { currentStreak: created.currentStreak, longestStreak: created.longestStreak, updated: true };
        }
        const lastDateStr = existing.lastActivityDate.toISOString().split('T')[0];
        if (lastDateStr === todayStr) {
            return { currentStreak: existing.currentStreak, longestStreak: existing.longestStreak, updated: false };
        }
        const yesterdayStr = yesterdayDate.toISOString().split('T')[0];
        let newStreak;
        let newStart;
        if (lastDateStr === yesterdayStr) {
            newStreak = existing.currentStreak + 1;
            newStart = existing.streakStartDate;
        }
        else {
            newStreak = 1;
            newStart = today;
        }
        const newLongest = Math.max(existing.longestStreak, newStreak);
        const updated = await this.prisma.userStreak.update({
            where: { id: existing.id },
            data: {
                currentStreak: newStreak,
                longestStreak: newLongest,
                lastActivityDate: today,
                streakStartDate: newStart,
            },
        });
        return { currentStreak: updated.currentStreak, longestStreak: updated.longestStreak, updated: true };
    }
};
exports.StreakService = StreakService;
exports.StreakService = StreakService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], StreakService);
//# sourceMappingURL=streak.service.js.map