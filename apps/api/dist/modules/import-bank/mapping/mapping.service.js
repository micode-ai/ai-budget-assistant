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
exports.MappingService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../../database/prisma.service");
let MappingService = class MappingService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    list(accountId) {
        return this.prisma.csvImportMapping.findMany({
            where: { accountId },
            orderBy: { createdAt: 'desc' },
        });
    }
    findByFingerprint(accountId, headerFingerprint) {
        return this.prisma.csvImportMapping.findFirst({
            where: { accountId, headerFingerprint },
        });
    }
    create(accountId, dto) {
        return this.prisma.csvImportMapping.create({
            data: {
                accountId,
                name: dto.name,
                headerFingerprint: dto.headerFingerprint,
                bankId: dto.bankId ?? 'universal',
                mapping: dto.mapping,
                delimiter: dto.delimiter ?? ';',
                encoding: dto.encoding ?? 'utf-8',
                amountFormat: dto.amountFormat ?? 'polish',
                dateFormat: dto.dateFormat ?? 'auto',
            },
        });
    }
    async delete(accountId, id) {
        const existing = await this.prisma.csvImportMapping.findFirst({
            where: { id, accountId },
        });
        if (!existing)
            throw new common_1.NotFoundException('Mapping not found');
        await this.prisma.csvImportMapping.delete({ where: { id } });
    }
    async rekey(id, headerFingerprint) {
        await this.prisma.csvImportMapping.update({
            where: { id },
            data: { headerFingerprint },
        });
    }
};
exports.MappingService = MappingService;
exports.MappingService = MappingService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], MappingService);
//# sourceMappingURL=mapping.service.js.map