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
var SignatureService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SignatureService = void 0;
exports.isQuarantined = isQuarantined;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../../database/prisma.service");
function isQuarantined(row) {
    return row.correctedCount > row.confirmedCount;
}
let SignatureService = SignatureService_1 = class SignatureService {
    constructor(prisma) {
        this.prisma = prisma;
        this.logger = new common_1.Logger(SignatureService_1.name);
    }
    async find(headerFingerprint) {
        const row = await this.prisma.bankStatementSignature.findUnique({
            where: { headerFingerprint },
        });
        if (!row)
            return null;
        if (isQuarantined(row))
            return null;
        return {
            mapping: row.mapping,
            delimiter: row.delimiter ?? undefined,
            amountFormat: row.amountFormat ?? undefined,
            dateFormat: row.dateFormat ?? undefined,
            bankLabel: row.bankLabel ?? undefined,
        };
    }
    async record(input) {
        const shared = {
            mapping: input.mapping,
            delimiter: input.delimiter ?? null,
            amountFormat: input.amountFormat ?? null,
            dateFormat: input.dateFormat ?? null,
            bankLabel: input.bankLabel ?? null,
        };
        try {
            const existing = await this.prisma.bankStatementSignature.findUnique({
                where: { headerFingerprint: input.headerFingerprint },
                select: { confirmedCount: true, correctedCount: true },
            });
            const resetCounters = existing != null && isQuarantined(existing);
            await this.prisma.bankStatementSignature.upsert({
                where: { headerFingerprint: input.headerFingerprint },
                create: {
                    headerFingerprint: input.headerFingerprint,
                    ...shared,
                    confirmedCount: 0,
                    correctedCount: 0,
                },
                update: resetCounters ? { ...shared, confirmedCount: 0, correctedCount: 0 } : shared,
            });
        }
        catch (e) {
            this.logger.warn(`Failed to record signature: ${e}`);
        }
    }
    async confirm(headerFingerprint) {
        await this.bump(headerFingerprint, 'confirmedCount');
    }
    async markCorrected(headerFingerprint) {
        await this.bump(headerFingerprint, 'correctedCount');
    }
    async bump(headerFingerprint, field) {
        try {
            await this.prisma.bankStatementSignature.update({
                where: { headerFingerprint },
                data: { [field]: { increment: 1 } },
            });
        }
        catch (e) {
            this.logger.warn(`Failed to bump ${field}: ${e}`);
        }
    }
};
exports.SignatureService = SignatureService;
exports.SignatureService = SignatureService = SignatureService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], SignatureService);
//# sourceMappingURL=signature.service.js.map