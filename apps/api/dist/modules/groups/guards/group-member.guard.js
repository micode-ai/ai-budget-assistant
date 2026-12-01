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
exports.GroupMemberGuard = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../../database/prisma.service");
let GroupMemberGuard = class GroupMemberGuard {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async canActivate(context) {
        const req = context.switchToHttp().getRequest();
        const member = await this.prisma.expenseGroupMember.findFirst({
            where: { groupId: req.params.groupId, userId: req.user.id, removedAt: null },
            select: {
                id: true,
                userId: true,
                groupId: true,
                group: { select: { id: true, ownerUserId: true, status: true } },
            },
        });
        if (!member)
            throw new common_1.NotFoundException('Group not found');
        req.groupId = member.groupId;
        req.groupMember = { id: member.id, userId: member.userId, group: member.group };
        return true;
    }
};
exports.GroupMemberGuard = GroupMemberGuard;
exports.GroupMemberGuard = GroupMemberGuard = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], GroupMemberGuard);
//# sourceMappingURL=group-member.guard.js.map