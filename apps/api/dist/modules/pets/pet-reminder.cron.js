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
var PetReminderCron_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.PetReminderCron = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const prisma_service_1 = require("../../database/prisma.service");
const notifications_service_1 = require("../notifications/notifications.service");
const pi18n = require("../notifications/pet-reminder-i18n");
const paginate_1 = require("../../common/utils/paginate");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const pet_reminder_util_1 = require("./pet-reminder.util");
const BATCH_SIZE = 500;
let PetReminderCron = PetReminderCron_1 = class PetReminderCron {
    constructor(prisma, notifications) {
        this.prisma = prisma;
        this.notifications = notifications;
        this.logger = new common_1.Logger(PetReminderCron_1.name);
    }
    async run() {
        await this.runFor(new Date());
    }
    async runFor(today) {
        const pages = (0, paginate_1.paginateById)((cursor) => this.prisma.pet.findMany({
            where: {
                isDeleted: false,
                OR: [{ nextVaccinationDate: { not: null } }, { nextParasiteTreatmentDate: { not: null } }],
            },
            select: { id: true, userId: true, name: true, nextVaccinationDate: true, nextParasiteTreatmentDate: true },
            take: BATCH_SIZE,
            orderBy: { id: 'asc' },
            ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        }), BATCH_SIZE);
        let sent = 0;
        for await (const pets of pages) {
            for (const p of pets) {
                for (const { kind, days } of (0, pet_reminder_util_1.duePetReminders)(p, today)) {
                    sent++;
                    this.notifications
                        .sendToUser(p.userId, (lang) => pi18n.petReminderTitle(lang, { name: p.name, kind, days }), (lang) => pi18n.petReminderBody(lang, { kind }), { petId: p.id, petReminderKind: kind }, 'subscription_renewal')
                        .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'PetReminderCron.sendToUser'));
                }
            }
        }
        this.logger.log(`pet care reminders: ${sent} sent`);
        return sent;
    }
};
exports.PetReminderCron = PetReminderCron;
__decorate([
    (0, schedule_1.Cron)('15 8 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], PetReminderCron.prototype, "run", null);
exports.PetReminderCron = PetReminderCron = PetReminderCron_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService])
], PetReminderCron);
//# sourceMappingURL=pet-reminder.cron.js.map