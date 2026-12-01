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
exports.AccountTransferService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
let AccountTransferService = class AccountTransferService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async create(accountId, userId, dto) {
        if (dto.fromAccountId !== accountId && dto.toAccountId !== accountId) {
            throw new common_1.ForbiddenException('Current account must be a party to the transfer');
        }
        await this.assertCanTransferBetween(userId, dto.fromAccountId, dto.toAccountId);
        const already = await this.prisma.accountTransfer.findUnique({
            where: { userId_clientId: { userId, clientId: dto.localId } },
        });
        if (already)
            return already;
        const countAsIncome = dto.countAsIncome ?? false;
        try {
            return await this.createRow(userId, dto, countAsIncome);
        }
        catch (e) {
            if (e.code === 'P2002') {
                const raced = await this.prisma.accountTransfer.findUnique({
                    where: { userId_clientId: { userId, clientId: dto.localId } },
                });
                if (raced)
                    return raced;
            }
            throw e;
        }
    }
    createRow(userId, dto, countAsIncome) {
        return this.prisma.$transaction(async (tx) => {
            let linkedIncomeId;
            if (countAsIncome) {
                const income = await tx.income.create({
                    data: {
                        accountId: dto.toAccountId,
                        userId,
                        clientId: `transfer-income-${dto.localId}`,
                        amount: dto.toAmount,
                        currencyCode: dto.toCurrency,
                        description: 'Transfer from account',
                        notes: dto.notes || undefined,
                        date: new Date(dto.date),
                    },
                });
                linkedIncomeId = income.id;
            }
            return tx.accountTransfer.create({
                data: {
                    userId,
                    clientId: dto.localId,
                    fromAccountId: dto.fromAccountId,
                    fromCurrency: dto.fromCurrency,
                    fromAmount: dto.fromAmount,
                    toAccountId: dto.toAccountId,
                    toCurrency: dto.toCurrency,
                    toAmount: dto.toAmount,
                    exchangeRate: dto.exchangeRate,
                    date: new Date(dto.date),
                    notes: dto.notes,
                    countAsIncome,
                    linkedIncomeId,
                },
            });
        });
    }
    async findAll(accountId, _userId) {
        return this.prisma.accountTransfer.findMany({
            where: {
                isDeleted: false,
                OR: [{ fromAccountId: accountId }, { toAccountId: accountId }],
            },
            orderBy: { date: 'desc' },
        });
    }
    async update(accountId, userId, id, dto) {
        const transfer = await this.findOwnedTransfer(accountId, userId, id);
        if (!transfer)
            throw new common_1.NotFoundException('Transfer not found');
        const nextFromAccountId = dto.fromAccountId ?? transfer.fromAccountId;
        const nextToAccountId = dto.toAccountId ?? transfer.toAccountId;
        const nextToCurrency = dto.toCurrency ?? transfer.toCurrency;
        if (nextFromAccountId === nextToAccountId) {
            throw new common_1.BadRequestException('Cannot transfer to the same account');
        }
        await this.assertCanTransferBetween(userId, nextFromAccountId, nextToAccountId);
        return this.prisma.$transaction(async (tx) => {
            const countAsIncome = dto.countAsIncome ?? transfer.countAsIncome;
            if (countAsIncome && !transfer.countAsIncome) {
                const income = await tx.income.create({
                    data: {
                        accountId: nextToAccountId,
                        userId,
                        clientId: `transfer-income-${transfer.clientId}`,
                        amount: dto.toAmount ?? transfer.toAmount,
                        currencyCode: nextToCurrency,
                        description: 'Transfer from account',
                        notes: dto.notes ?? transfer.notes ?? undefined,
                        date: dto.date ? new Date(dto.date) : transfer.date,
                    },
                });
                return tx.accountTransfer.update({
                    where: { id: transfer.id },
                    data: {
                        ...this.buildUpdateData(dto),
                        countAsIncome: true,
                        linkedIncomeId: income.id,
                        syncVersion: { increment: 1 },
                    },
                });
            }
            else if (!countAsIncome && transfer.countAsIncome && transfer.linkedIncomeId) {
                await tx.income.update({
                    where: { id: transfer.linkedIncomeId },
                    data: { isDeleted: true, syncVersion: { increment: 1 } },
                });
                return tx.accountTransfer.update({
                    where: { id: transfer.id },
                    data: {
                        ...this.buildUpdateData(dto),
                        countAsIncome: false,
                        linkedIncomeId: null,
                        syncVersion: { increment: 1 },
                    },
                });
            }
            else {
                if (transfer.linkedIncomeId && countAsIncome) {
                    await tx.income.update({
                        where: { id: transfer.linkedIncomeId },
                        data: {
                            accountId: nextToAccountId,
                            currencyCode: nextToCurrency,
                            amount: dto.toAmount ?? transfer.toAmount,
                            notes: dto.notes !== undefined ? (dto.notes || undefined) : undefined,
                            date: dto.date ? new Date(dto.date) : undefined,
                            syncVersion: { increment: 1 },
                        },
                    });
                }
                return tx.accountTransfer.update({
                    where: { id: transfer.id },
                    data: {
                        ...this.buildUpdateData(dto),
                        countAsIncome,
                        syncVersion: { increment: 1 },
                    },
                });
            }
        });
    }
    findOwnedTransfer(accountId, _userId, id) {
        return this.prisma.accountTransfer.findFirst({
            where: {
                isDeleted: false,
                AND: [
                    { OR: [{ id }, { clientId: id }] },
                    { OR: [{ fromAccountId: accountId }, { toAccountId: accountId }] },
                ],
            },
        });
    }
    async assertCanTransferBetween(userId, fromAccountId, toAccountId) {
        const [fromMembership, toMembership] = await Promise.all([
            this.prisma.accountMember.findUnique({
                where: { accountId_userId: { accountId: fromAccountId, userId } },
            }),
            this.prisma.accountMember.findUnique({
                where: { accountId_userId: { accountId: toAccountId, userId } },
            }),
        ]);
        if (!fromMembership || !toMembership) {
            throw new common_1.ForbiddenException('You must be a member of both accounts');
        }
        if (fromMembership.role === 'viewer') {
            throw new common_1.ForbiddenException('Viewers cannot create transfers');
        }
    }
    buildUpdateData(dto) {
        const data = {};
        if (dto.fromAccountId !== undefined)
            data.fromAccountId = dto.fromAccountId;
        if (dto.toAccountId !== undefined)
            data.toAccountId = dto.toAccountId;
        if (dto.fromCurrency !== undefined)
            data.fromCurrency = dto.fromCurrency;
        if (dto.toCurrency !== undefined)
            data.toCurrency = dto.toCurrency;
        if (dto.fromAmount !== undefined)
            data.fromAmount = dto.fromAmount;
        if (dto.toAmount !== undefined)
            data.toAmount = dto.toAmount;
        if (dto.exchangeRate !== undefined)
            data.exchangeRate = dto.exchangeRate;
        if (dto.date !== undefined)
            data.date = new Date(dto.date);
        if (dto.notes !== undefined)
            data.notes = dto.notes;
        return data;
    }
    async remove(accountId, userId, id) {
        const transfer = await this.findOwnedTransfer(accountId, userId, id);
        if (!transfer)
            throw new common_1.NotFoundException('Transfer not found');
        await this.assertCanTransferBetween(userId, transfer.fromAccountId, transfer.toAccountId);
        await this.prisma.$transaction(async (tx) => {
            if (transfer.countAsIncome && transfer.linkedIncomeId) {
                await tx.income.update({
                    where: { id: transfer.linkedIncomeId },
                    data: { isDeleted: true, syncVersion: { increment: 1 } },
                });
            }
            await tx.accountTransfer.update({
                where: { id: transfer.id },
                data: { isDeleted: true, syncVersion: { increment: 1 } },
            });
        });
        return { success: true };
    }
};
exports.AccountTransferService = AccountTransferService;
exports.AccountTransferService = AccountTransferService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], AccountTransferService);
//# sourceMappingURL=account-transfer.service.js.map