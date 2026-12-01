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
exports.ImportBatchesService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const ROLLBACK_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
let ImportBatchesService = class ImportBatchesService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async list(accountId) {
        const batches = await this.prisma.importBatch.findMany({
            where: { accountId },
            orderBy: { importedAt: 'desc' },
            take: 20,
        });
        const cutoff = new Date(Date.now() - ROLLBACK_WINDOW_MS);
        return {
            batches: batches.map((b) => ({
                id: b.id,
                source: b.source,
                importedAt: b.importedAt.toISOString(),
                rowCount: b.rowCount,
                status: b.status,
                canRollback: b.status === 'committed' && b.importedAt >= cutoff,
            })),
        };
    }
    async rollback(accountId, batchId) {
        const batch = await this.prisma.importBatch.findFirst({
            where: { id: batchId, accountId },
        });
        if (!batch)
            throw new common_1.NotFoundException('Import batch not found');
        if (batch.status === 'rolled_back')
            throw new common_1.ForbiddenException('Already rolled back');
        const cutoff = new Date(Date.now() - ROLLBACK_WINDOW_MS);
        if (batch.importedAt < cutoff) {
            throw new common_1.ForbiddenException('Rollback window expired (30 days)');
        }
        const [expenses, incomes, exchanges] = await this.prisma.$transaction([
            this.prisma.expense.updateMany({
                where: { importBatchId: batchId, accountId },
                data: { isDeleted: true, externalRef: null },
            }),
            this.prisma.income.updateMany({
                where: { importBatchId: batchId, accountId },
                data: { isDeleted: true, externalRef: null },
            }),
            this.prisma.currencyExchange.updateMany({
                where: { importBatchId: batchId, accountId },
                data: { isDeleted: true, externalRef: null },
            }),
        ]);
        await this.prisma.importBatch.update({
            where: { id: batchId },
            data: { status: 'rolled_back' },
        });
        return { rolledBack: expenses.count + incomes.count + exchanges.count };
    }
    async createBatch(tx, data) {
        const batch = await tx.importBatch.create({
            data: {
                accountId: data.accountId,
                userId: data.userId,
                source: data.source,
                rowCount: 0,
                status: 'committed',
            },
        });
        return batch.id;
    }
    async finalizeBatch(tx, batchId, rowCount) {
        await tx.importBatch.update({
            where: { id: batchId },
            data: { rowCount },
        });
    }
};
exports.ImportBatchesService = ImportBatchesService;
exports.ImportBatchesService = ImportBatchesService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], ImportBatchesService);
//# sourceMappingURL=import-batches.service.js.map