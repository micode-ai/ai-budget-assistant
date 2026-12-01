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
var CommunityReceiptSeenPruneCron_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.CommunityReceiptSeenPruneCron = exports.RECEIPT_SEEN_RETENTION_WEEKS = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const prisma_service_1 = require("../../database/prisma.service");
exports.RECEIPT_SEEN_RETENTION_WEEKS = 12;
let CommunityReceiptSeenPruneCron = CommunityReceiptSeenPruneCron_1 = class CommunityReceiptSeenPruneCron {
    constructor(prisma) {
        this.prisma = prisma;
        this.logger = new common_1.Logger(CommunityReceiptSeenPruneCron_1.name);
    }
    async prune(now = new Date()) {
        try {
            const cutoff = new Date(now.getTime() - exports.RECEIPT_SEEN_RETENTION_WEEKS * 7 * 24 * 60 * 60 * 1000);
            const { count } = await this.prisma.communityReceiptSeen.deleteMany({ where: { weekStart: { lt: cutoff } } });
            if (count > 0)
                this.logger.log(`pruned ${count} community_receipt_seen rows`);
            await this.prisma.communityStorePinCandidate.deleteMany({ where: { createdAt: { lt: cutoff } } });
            return count;
        }
        catch (e) {
            this.logger.warn(`prune failed: ${e instanceof Error ? e.message : String(e)}`);
            return 0;
        }
    }
};
exports.CommunityReceiptSeenPruneCron = CommunityReceiptSeenPruneCron;
__decorate([
    (0, schedule_1.Cron)('30 3 * * 0'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Date]),
    __metadata("design:returntype", Promise)
], CommunityReceiptSeenPruneCron.prototype, "prune", null);
exports.CommunityReceiptSeenPruneCron = CommunityReceiptSeenPruneCron = CommunityReceiptSeenPruneCron_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], CommunityReceiptSeenPruneCron);
//# sourceMappingURL=community-receipt-seen-prune.cron.js.map