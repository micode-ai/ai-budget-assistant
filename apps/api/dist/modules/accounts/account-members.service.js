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
exports.AccountMembersService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const accounts_service_1 = require("./accounts.service");
let AccountMembersService = class AccountMembersService {
    constructor(prisma, accountsService) {
        this.prisma = prisma;
        this.accountsService = accountsService;
    }
    async getMembers(accountId, userId) {
        await this.accountsService.validateAccess(accountId, userId);
        return this.prisma.accountMember.findMany({
            where: { accountId },
            include: {
                user: { select: { id: true, name: true, email: true } },
            },
            orderBy: { joinedAt: 'asc' },
        });
    }
    async updateMemberRole(accountId, memberId, userId, dto) {
        await this.accountsService.validateAccess(accountId, userId, 'owner');
        const member = await this.prisma.accountMember.findFirst({
            where: { id: memberId, accountId },
        });
        if (!member) {
            throw new common_1.NotFoundException('Member not found');
        }
        if (member.role === 'owner') {
            throw new common_1.BadRequestException('Cannot change the owner role');
        }
        return this.prisma.accountMember.update({
            where: { id: memberId },
            data: { role: dto.role },
            include: {
                user: { select: { id: true, name: true, email: true } },
            },
        });
    }
    async removeMember(accountId, memberId, userId) {
        await this.accountsService.validateAccess(accountId, userId, 'owner');
        const member = await this.prisma.accountMember.findFirst({
            where: { id: memberId, accountId },
        });
        if (!member) {
            throw new common_1.NotFoundException('Member not found');
        }
        if (member.role === 'owner') {
            throw new common_1.BadRequestException('Cannot remove the account owner');
        }
        await this.prisma.accountMember.delete({
            where: { id: memberId },
        });
        const account = await this.prisma.account.findUnique({
            where: { id: accountId },
            select: { encryptionEnabled: true },
        });
        if (account?.encryptionEnabled) {
            await this.prisma.accountEncryptionKey.deleteMany({
                where: { accountId, userId: member.userId },
            });
            await this.prisma.account.update({
                where: { id: accountId },
                data: { keyRotationNeeded: true },
            });
        }
        return { success: true };
    }
    async leaveAccount(accountId, userId) {
        const membership = await this.accountsService.validateAccess(accountId, userId);
        if (membership.role === 'owner') {
            throw new common_1.BadRequestException('Account owner cannot leave. Transfer ownership or delete the account.');
        }
        await this.prisma.accountMember.delete({
            where: { id: membership.id },
        });
        return { success: true };
    }
    async updatePaymentInfo(accountId, userId, dto) {
        await this.prisma.accountMember.updateMany({
            where: { accountId, userId },
            data: { paymentMethod: dto.paymentMethod, paymentHandle: dto.paymentHandle },
        });
        return { paymentMethod: dto.paymentMethod, paymentHandle: dto.paymentHandle };
    }
};
exports.AccountMembersService = AccountMembersService;
exports.AccountMembersService = AccountMembersService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        accounts_service_1.AccountsService])
], AccountMembersService);
//# sourceMappingURL=account-members.service.js.map