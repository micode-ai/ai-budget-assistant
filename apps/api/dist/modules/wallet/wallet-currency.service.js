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
var WalletCurrencyService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.WalletCurrencyService = void 0;
const common_1 = require("@nestjs/common");
const crypto_1 = require("crypto");
const prisma_service_1 = require("../../database/prisma.service");
let WalletCurrencyService = WalletCurrencyService_1 = class WalletCurrencyService {
    constructor(prisma) {
        this.prisma = prisma;
        this.logger = new common_1.Logger(WalletCurrencyService_1.name);
    }
    async ensureCurrencies(accountId, userId, codes) {
        const wanted = [...new Set(codes.filter((c) => c && c.trim()))];
        if (wanted.length === 0)
            return;
        try {
            const existing = await this.prisma.walletBalance.findMany({
                where: { accountId, currencyCode: { in: wanted } },
                select: { currencyCode: true },
            });
            const known = new Set(existing.map((e) => e.currencyCode));
            const missing = wanted.filter((c) => !known.has(c));
            if (missing.length === 0)
                return;
            const attributedTo = userId ?? (await this.resolveOwnerId(accountId));
            if (!attributedTo)
                return;
            await this.prisma.walletBalance.createMany({
                data: missing.map((currencyCode) => ({
                    accountId,
                    userId: attributedTo,
                    clientId: (0, crypto_1.randomUUID)(),
                    currencyCode,
                    initialAmount: 0,
                })),
                skipDuplicates: true,
            });
        }
        catch (error) {
            this.logger.warn(`Failed to ensure wallet currencies for account ${accountId}: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    async resolveOwnerId(accountId) {
        const owner = await this.prisma.accountMember.findFirst({
            where: { accountId, role: 'owner' },
            select: { userId: true },
        });
        if (owner)
            return owner.userId;
        const anyMember = await this.prisma.accountMember.findFirst({
            where: { accountId },
            select: { userId: true },
        });
        return anyMember?.userId ?? null;
    }
};
exports.WalletCurrencyService = WalletCurrencyService;
exports.WalletCurrencyService = WalletCurrencyService = WalletCurrencyService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], WalletCurrencyService);
//# sourceMappingURL=wallet-currency.service.js.map