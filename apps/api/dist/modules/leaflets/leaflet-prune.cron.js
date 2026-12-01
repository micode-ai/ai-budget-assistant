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
var LeafletPruneCron_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.LeafletPruneCron = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const prisma_service_1 = require("../../database/prisma.service");
let LeafletPruneCron = LeafletPruneCron_1 = class LeafletPruneCron {
    constructor(prisma) {
        this.prisma = prisma;
        this.logger = new common_1.Logger(LeafletPruneCron_1.name);
    }
    async prune() {
        const { count } = await this.prisma.leaflet.deleteMany({
            where: { kind: 'personal', expiresAt: { lt: new Date() } },
        });
        if (count > 0)
            this.logger.log(`Pruned ${count} expired personal leaflet(s)`);
        const today = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
        const promos = await this.prisma.communityPromoObservation.deleteMany({ where: { validTo: { lt: today } } });
        if (promos.count > 0)
            this.logger.log(`Pruned ${promos.count} ended community promo observation(s)`);
    }
};
exports.LeafletPruneCron = LeafletPruneCron;
__decorate([
    (0, schedule_1.Cron)('30 3 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], LeafletPruneCron.prototype, "prune", null);
exports.LeafletPruneCron = LeafletPruneCron = LeafletPruneCron_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], LeafletPruneCron);
//# sourceMappingURL=leaflet-prune.cron.js.map