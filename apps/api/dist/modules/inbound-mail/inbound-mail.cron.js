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
var InboundMailCron_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.InboundMailCron = exports.MAX_ATTEMPTS = exports.STUCK_AFTER_MS = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const schedule_1 = require("@nestjs/schedule");
const prisma_service_1 = require("../../database/prisma.service");
const paginate_1 = require("../../common/utils/paginate");
const inbound_receipt_processor_service_1 = require("./inbound-receipt-processor.service");
const inbound_mail_config_1 = require("./inbound-mail.config");
Object.defineProperty(exports, "STUCK_AFTER_MS", { enumerable: true, get: function () { return inbound_mail_config_1.STUCK_AFTER_MS; } });
exports.MAX_ATTEMPTS = 3;
let InboundMailCron = InboundMailCron_1 = class InboundMailCron {
    constructor(prisma, config, processor) {
        this.prisma = prisma;
        this.config = config;
        this.processor = processor;
        this.logger = new common_1.Logger(InboundMailCron_1.name);
    }
    async requeueStuck() {
        if (!(0, inbound_mail_config_1.isInboundMailEnabled)(this.config))
            return;
        const cutoff = new Date(Date.now() - inbound_mail_config_1.STUCK_AFTER_MS);
        await this.prisma.inboundReceipt.updateMany({
            where: { status: { in: ['received', 'processing'] }, updatedAt: { lt: cutoff }, attempts: { gte: exports.MAX_ATTEMPTS } },
            data: { status: 'failed', errorCode: 'MAX_ATTEMPTS' },
        });
        const pages = (0, paginate_1.paginateById)((cursor) => this.prisma.inboundReceipt.findMany({
            where: { status: { in: ['received', 'processing'] }, updatedAt: { lt: cutoff }, attempts: { lt: exports.MAX_ATTEMPTS } },
            orderBy: { id: 'asc' },
            take: 100,
            ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            select: { id: true },
        }), 100);
        for await (const page of pages) {
            for (const { id } of page) {
                await this.processor.process(id).catch((err) => this.logger.warn(`requeue ${id} failed: ${err instanceof Error ? err.message : String(err)}`));
            }
        }
    }
    async purgeExpired() {
        const now = new Date();
        const pages = (0, paginate_1.paginateById)((cursor) => this.prisma.inboundReceipt.findMany({
            where: { expiresAt: { lt: now } },
            orderBy: { id: 'asc' },
            take: 500,
            ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            select: { id: true },
        }));
        let deleted = 0;
        for await (const page of pages) {
            const res = await this.prisma.inboundReceipt.deleteMany({ where: { id: { in: page.map((r) => r.id) } } });
            deleted += res.count;
        }
        if (deleted > 0)
            this.logger.log(`purged ${deleted} expired inbound receipts`);
    }
};
exports.InboundMailCron = InboundMailCron;
__decorate([
    (0, schedule_1.Cron)('*/10 * * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], InboundMailCron.prototype, "requeueStuck", null);
__decorate([
    (0, schedule_1.Cron)('30 3 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], InboundMailCron.prototype, "purgeExpired", null);
exports.InboundMailCron = InboundMailCron = InboundMailCron_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        config_1.ConfigService,
        inbound_receipt_processor_service_1.InboundReceiptProcessorService])
], InboundMailCron);
//# sourceMappingURL=inbound-mail.cron.js.map