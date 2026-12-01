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
var TelemetryCleanupCron_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.TelemetryCleanupCron = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const prisma_service_1 = require("../../database/prisma.service");
const RETENTION_DAYS = 90;
let TelemetryCleanupCron = TelemetryCleanupCron_1 = class TelemetryCleanupCron {
    constructor(prisma) {
        this.prisma = prisma;
        this.logger = new common_1.Logger(TelemetryCleanupCron_1.name);
    }
    async handleCron() {
        const deleted = await this.prune();
        if (deleted > 0) {
            this.logger.log(`Pruned ${deleted} telemetry events older than ${RETENTION_DAYS} days`);
        }
        const deletedErrors = await this.pruneClientErrors();
        if (deletedErrors > 0) {
            this.logger.log(`Pruned ${deletedErrors} client errors older than ${RETENTION_DAYS} days`);
        }
    }
    async prune() {
        const cutoff = new Date(Date.now() - RETENTION_DAYS * 86_400_000);
        try {
            const { count } = await this.prisma.telemetryEvent.deleteMany({
                where: { createdAt: { lt: cutoff } },
            });
            return count;
        }
        catch (error) {
            this.logger.warn(`Telemetry prune failed: ${error}`);
            return 0;
        }
    }
    async pruneClientErrors() {
        const cutoff = new Date(Date.now() - RETENTION_DAYS * 86_400_000);
        try {
            const { count } = await this.prisma.clientError.deleteMany({
                where: { createdAt: { lt: cutoff } },
            });
            return count;
        }
        catch (error) {
            this.logger.warn(`Client error prune failed: ${error}`);
            return 0;
        }
    }
};
exports.TelemetryCleanupCron = TelemetryCleanupCron;
__decorate([
    (0, schedule_1.Cron)('0 3 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], TelemetryCleanupCron.prototype, "handleCron", null);
exports.TelemetryCleanupCron = TelemetryCleanupCron = TelemetryCleanupCron_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], TelemetryCleanupCron);
//# sourceMappingURL=telemetry-cleanup.cron.js.map