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
var VehicleRenewalCron_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.VehicleRenewalCron = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const prisma_service_1 = require("../../database/prisma.service");
const notifications_service_1 = require("../notifications/notifications.service");
const vi18n = require("../notifications/vehicle-renewal-i18n");
const paginate_1 = require("../../common/utils/paginate");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const vehicle_renewal_util_1 = require("./vehicle-renewal.util");
const service_interval_util_1 = require("./service-interval.util");
const BATCH_SIZE = 500;
let VehicleRenewalCron = VehicleRenewalCron_1 = class VehicleRenewalCron {
    constructor(prisma, notifications) {
        this.prisma = prisma;
        this.notifications = notifications;
        this.logger = new common_1.Logger(VehicleRenewalCron_1.name);
    }
    async run() {
        const today = new Date();
        const pages = (0, paginate_1.paginateById)((cursor) => this.prisma.vehicle.findMany({
            where: {
                isDeleted: false,
                OR: [
                    { nextInsuranceDate: { not: null } },
                    { nextInspectionDate: { not: null } },
                    { nextServiceDate: { not: null } },
                    { nextServiceOdometer: { not: null } },
                    { serviceIntervalKm: { not: null }, lastServiceKm: { not: null } },
                ],
            },
            select: {
                id: true,
                userId: true,
                name: true,
                nextInsuranceDate: true,
                nextInspectionDate: true,
                nextServiceDate: true,
                nextServiceOdometer: true,
                serviceIntervalKm: true,
                lastServiceKm: true,
                serviceOdometerNudgedFor: true,
            },
            take: BATCH_SIZE,
            orderBy: { id: 'asc' },
            ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        }), BATCH_SIZE);
        let sent = 0;
        for await (const vehicles of pages) {
            const latest = await this.prisma.fuelLog.groupBy({
                by: ['vehicleId'],
                where: { vehicleId: { in: vehicles.map((v) => v.id) }, expense: { isDeleted: false } },
                _max: { odometerKm: true },
            });
            const kmByVehicle = new Map(latest.map((r) => [r.vehicleId, r._max.odometerKm]));
            const intervalIds = vehicles.filter((v) => v.serviceIntervalKm != null && v.lastServiceKm != null).map((v) => v.id);
            const logs = intervalIds.length
                ? await this.prisma.fuelLog.findMany({
                    where: { vehicleId: { in: intervalIds }, expense: { isDeleted: false } },
                    select: { vehicleId: true, odometerKm: true, expense: { select: { date: true } } },
                })
                : [];
            for (const v of vehicles) {
                const { id, userId, name } = v;
                for (const { kind, days } of (0, vehicle_renewal_util_1.dueRenewals)(v, today)) {
                    sent++;
                    this.notifications
                        .sendToUser(userId, (lang) => vi18n.vehicleRenewalTitle(lang, { name, kind, days }), (lang) => vi18n.vehicleRenewalBody(lang, { kind }), { vehicleId: id, renewalKind: kind }, 'subscription_renewal')
                        .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'VehicleRenewalCron.sendToUser#date'));
                }
                let km = kmByVehicle.get(id) ?? null;
                const target = (0, service_interval_util_1.serviceTargetKm)({
                    intervalKm: v.serviceIntervalKm,
                    lastServiceKm: v.lastServiceKm,
                    legacyTargetKm: v.nextServiceOdometer,
                });
                if (v.serviceIntervalKm != null && v.lastServiceKm != null) {
                    const f = (0, service_interval_util_1.serviceForecast)({
                        intervalKm: v.serviceIntervalKm,
                        lastServiceKm: v.lastServiceKm,
                        legacyTargetKm: v.nextServiceOdometer,
                        readings: logs.filter((l) => l.vehicleId === id).map((l) => ({ date: l.expense.date, odometerKm: l.odometerKm })),
                        today,
                    });
                    km = f ? f.estimatedKm : km;
                }
                if (target != null && (0, vehicle_renewal_util_1.odometerNudgeDue)(target, km, v.serviceOdometerNudgedFor)) {
                    await this.prisma.vehicle.update({ where: { id }, data: { serviceOdometerNudgedFor: target } });
                    const left = Math.max(0, target - (km ?? target));
                    sent++;
                    this.notifications
                        .sendToUser(userId, (lang) => vi18n.vehicleServiceOdometerTitle(lang, { name }), (lang) => vi18n.vehicleServiceOdometerBody(lang, { km: left }), { vehicleId: id, renewalKind: 'service' }, 'subscription_renewal')
                        .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'VehicleRenewalCron.sendToUser#odometer'));
                }
            }
        }
        this.logger.log(`vehicle renewal reminders: ${sent} sent`);
    }
};
exports.VehicleRenewalCron = VehicleRenewalCron;
__decorate([
    (0, schedule_1.Cron)('0 8 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], VehicleRenewalCron.prototype, "run", null);
exports.VehicleRenewalCron = VehicleRenewalCron = VehicleRenewalCron_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService])
], VehicleRenewalCron);
//# sourceMappingURL=vehicle-renewal.cron.js.map