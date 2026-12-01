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
exports.TripSettleUpService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const exchange_rate_service_1 = require("../currency-exchange/exchange-rate.service");
const settle_up_calculator_1 = require("./settle-up-calculator");
const fx_1 = require("../../common/utils/fx");
let TripSettleUpService = class TripSettleUpService {
    constructor(prisma, exchangeRateService) {
        this.prisma = prisma;
        this.exchangeRateService = exchangeRateService;
    }
    async getBalances(accountId) {
        const account = await this.prisma.account.findUnique({ where: { id: accountId } });
        const baseCurrency = account?.currencyCode ?? 'USD';
        const rates = await (0, fx_1.getRatesSafe)(this.exchangeRateService, baseCurrency);
        let fxApproximate = rates === null;
        const expenses = await this.prisma.expense.findMany({
            where: { accountId, isDeleted: false, paidByUserId: { not: null } },
            include: { shares: true },
        });
        const shareInputs = expenses
            .filter((e) => e.shares.length > 0)
            .map((e) => {
            const amount = Number(e.amount);
            const convertedAmount = rates
                ? (0, fx_1.convertAmount)(amount, e.currencyCode, baseCurrency, rates)
                : amount;
            if (convertedAmount === null)
                fxApproximate = true;
            return {
                expenseId: e.id,
                paidByUserId: e.paidByUserId,
                amountInAccountCurrency: convertedAmount ?? amount,
                shares: e.shares.map((s) => {
                    const shareAmount = Number(s.shareAmount);
                    const converted = rates
                        ? (0, fx_1.convertAmount)(shareAmount, e.currencyCode, baseCurrency, rates)
                        : shareAmount;
                    if (converted === null)
                        fxApproximate = true;
                    return { userId: s.userId, shareAmount: converted ?? shareAmount };
                }),
            };
        });
        const balances = (0, settle_up_calculator_1.computeBalances)(shareInputs);
        const confirmedTxns = await this.prisma.settleUpTransaction.findMany({
            where: { accountId, status: 'confirmed' },
        });
        const net = new Map(balances.map((b) => [b.userId, b.netAmount]));
        for (const txn of confirmedTxns) {
            const amount = Number(txn.amount);
            net.set(txn.fromUserId, (0, settle_up_calculator_1.round2)((net.get(txn.fromUserId) ?? 0) + amount));
            net.set(txn.toUserId, (0, settle_up_calculator_1.round2)((net.get(txn.toUserId) ?? 0) - amount));
        }
        const adjustedBalances = Array.from(net.entries()).map(([userId, netAmount]) => ({
            userId,
            netAmount,
        }));
        const pendingTransactions = await this.prisma.settleUpTransaction.findMany({
            where: { accountId, status: 'pending' },
        });
        const members = await this.prisma.accountMember.findMany({
            where: { accountId },
            include: { user: { select: { name: true } } },
        });
        const nameByUserId = new Map(members.map((m) => [m.userId, m.user.name]));
        return {
            balances: adjustedBalances.map((b) => ({
                userId: b.userId,
                userName: nameByUserId.get(b.userId) ?? 'Unknown',
                netAmount: b.netAmount,
            })),
            suggestedTransfers: (0, settle_up_calculator_1.simplifyDebts)(adjustedBalances),
            currencyCode: baseCurrency,
            fxApproximate,
            pendingTransactions: pendingTransactions.map((t) => ({
                id: t.id,
                accountId: t.accountId,
                fromUserId: t.fromUserId,
                toUserId: t.toUserId,
                amount: Number(t.amount),
                method: t.method,
                status: t.status,
                confirmedAt: t.confirmedAt ? t.confirmedAt.toISOString() : null,
                createdAt: t.createdAt.toISOString(),
            })),
        };
    }
    async createPayment(accountId, dto, callerUserId) {
        if (dto.fromUserId !== callerUserId) {
            throw new common_1.ForbiddenException('You can only record payments you are making yourself');
        }
        const { suggestedTransfers } = await this.getBalances(accountId);
        const matchesSuggestedTransfer = suggestedTransfers.some((t) => t.fromUserId === dto.fromUserId &&
            t.toUserId === dto.toUserId &&
            Math.abs(t.amount - dto.amount) < 0.01);
        if (!matchesSuggestedTransfer) {
            throw new common_1.BadRequestException('This payment does not match a suggested transfer for this account');
        }
        const account = await this.prisma.account.findUnique({ where: { id: accountId } });
        const currencyCode = account?.currencyCode ?? 'USD';
        const transaction = await this.prisma.settleUpTransaction.create({
            data: {
                accountId,
                fromUserId: dto.fromUserId,
                toUserId: dto.toUserId,
                amount: dto.amount,
                status: 'pending',
            },
        });
        const creditor = await this.prisma.accountMember.findFirst({
            where: { accountId, userId: dto.toUserId },
        });
        let paymentLink = null;
        let manualInstructions = false;
        if (creditor?.paymentMethod === 'revolut' && creditor.paymentHandle) {
            paymentLink = `https://revolut.me/${encodeURIComponent(creditor.paymentHandle)}?amount=${encodeURIComponent(String(dto.amount))}&currency=${currencyCode}`;
        }
        else if (creditor?.paymentMethod === 'paypal' && creditor.paymentHandle) {
            paymentLink = `https://paypal.me/${encodeURIComponent(creditor.paymentHandle)}/${encodeURIComponent(String(dto.amount))}${currencyCode}`;
        }
        else if (creditor?.paymentMethod === 'blik' && creditor.paymentHandle) {
            manualInstructions = true;
        }
        return {
            transactionId: transaction.id,
            paymentLink,
            manualInstructions,
            paymentHandle: creditor?.paymentHandle ?? null,
        };
    }
    async confirmPayment(accountId, transactionId, callerUserId) {
        const transaction = await this.prisma.settleUpTransaction.findFirst({
            where: { id: transactionId, accountId },
        });
        if (!transaction) {
            throw new common_1.NotFoundException('Settle-up transaction not found');
        }
        if (transaction.toUserId !== callerUserId) {
            throw new common_1.ForbiddenException('Only the receiver can confirm this payment');
        }
        return this.prisma.settleUpTransaction.update({
            where: { id: transactionId },
            data: { status: 'confirmed', confirmedAt: new Date() },
        });
    }
};
exports.TripSettleUpService = TripSettleUpService;
exports.TripSettleUpService = TripSettleUpService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        exchange_rate_service_1.ExchangeRateService])
], TripSettleUpService);
//# sourceMappingURL=trip-settle-up.service.js.map