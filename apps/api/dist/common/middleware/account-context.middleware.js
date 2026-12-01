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
exports.AccountContextGuard = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
let AccountContextGuard = class AccountContextGuard {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async canActivate(context) {
        const req = context.switchToHttp().getRequest();
        if (!req.user?.id) {
            return true;
        }
        let accountId = req.headers['x-account-id'];
        if (!accountId) {
            accountId = req.user.defaultAccountId || '';
        }
        if (!accountId) {
            throw new common_1.ForbiddenException('No account context available');
        }
        const membership = await this.prisma.accountMember.findUnique({
            where: {
                accountId_userId: { accountId, userId: req.user.id },
            },
            include: { account: { select: { monthAnchorDay: true } } },
        });
        if (!membership) {
            throw new common_1.ForbiddenException('Not a member of this account');
        }
        req.accountId = accountId;
        req.accountRole = membership.role;
        req.monthAnchorDay = membership.account?.monthAnchorDay ?? null;
        return true;
    }
};
exports.AccountContextGuard = AccountContextGuard;
exports.AccountContextGuard = AccountContextGuard = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], AccountContextGuard);
//# sourceMappingURL=account-context.middleware.js.map