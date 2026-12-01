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
exports.AccountGroupsService = exports.MAX_GROUPS_PER_USER = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
exports.MAX_GROUPS_PER_USER = 20;
let AccountGroupsService = class AccountGroupsService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async memberIds(userId) {
        const rows = await this.prisma.accountMember.findMany({ where: { userId }, select: { accountId: true } });
        return new Set(rows.map((r) => r.accountId));
    }
    toDto(g, members) {
        return { id: g.id, name: g.name, accountIds: g.accounts.map((a) => a.accountId).filter((id) => members.has(id)) };
    }
    async checkedAccountIds(userId, dto) {
        const ids = [...new Set(dto.accountIds)];
        const members = await this.memberIds(userId);
        if (ids.some((id) => !members.has(id)))
            throw new common_1.ForbiddenException('Not a member of that account');
        return ids;
    }
    async findOwned(userId, id) {
        const g = await this.prisma.accountGroup.findFirst({
            where: { id, userId },
            include: { accounts: { select: { accountId: true } } },
        });
        if (!g)
            throw new common_1.NotFoundException('Group not found');
        return g;
    }
    async list(userId) {
        const [groups, members] = await Promise.all([
            this.prisma.accountGroup.findMany({
                where: { userId },
                orderBy: { createdAt: 'asc' },
                include: { accounts: { select: { accountId: true } } },
            }),
            this.memberIds(userId),
        ]);
        return groups.map((g) => this.toDto(g, members));
    }
    async create(userId, dto) {
        if ((await this.prisma.accountGroup.count({ where: { userId } })) >= exports.MAX_GROUPS_PER_USER) {
            throw new common_1.BadRequestException('GROUP_LIMIT');
        }
        const ids = await this.checkedAccountIds(userId, dto);
        const g = await this.prisma.accountGroup.create({
            data: { userId, name: dto.name.trim(), accounts: { create: ids.map((accountId) => ({ accountId })) } },
            include: { accounts: { select: { accountId: true } } },
        });
        return { id: g.id, name: g.name, accountIds: g.accounts.map((a) => a.accountId) };
    }
    async update(userId, id, dto) {
        await this.findOwned(userId, id);
        const ids = await this.checkedAccountIds(userId, dto);
        const g = await this.prisma.accountGroup.update({
            where: { id },
            data: {
                name: dto.name.trim(),
                accounts: { deleteMany: {}, create: ids.map((accountId) => ({ accountId })) },
            },
            include: { accounts: { select: { accountId: true } } },
        });
        return { id: g.id, name: g.name, accountIds: g.accounts.map((a) => a.accountId) };
    }
    async remove(userId, id) {
        await this.findOwned(userId, id);
        await this.prisma.accountGroup.delete({ where: { id } });
    }
    async resolveAccountIds(userId, id) {
        const [g, members] = await Promise.all([this.findOwned(userId, id), this.memberIds(userId)]);
        return this.toDto(g, members).accountIds;
    }
};
exports.AccountGroupsService = AccountGroupsService;
exports.AccountGroupsService = AccountGroupsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], AccountGroupsService);
//# sourceMappingURL=account-groups.service.js.map