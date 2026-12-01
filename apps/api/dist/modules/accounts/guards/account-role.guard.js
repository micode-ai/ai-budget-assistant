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
exports.AccountRoleGuard = exports.RequireRole = exports.REQUIRED_ROLE_KEY = exports.ViewerBlockGuard = void 0;
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const accounts_service_1 = require("../accounts.service");
class ViewerBlockGuard {
    canActivate(context) {
        const req = context.switchToHttp().getRequest();
        if (req.accountRole === 'viewer') {
            throw new common_1.ForbiddenException('Viewers cannot modify data');
        }
        return true;
    }
}
exports.ViewerBlockGuard = ViewerBlockGuard;
exports.REQUIRED_ROLE_KEY = 'requiredAccountRole';
const RequireRole = (role) => (0, common_1.SetMetadata)(exports.REQUIRED_ROLE_KEY, role);
exports.RequireRole = RequireRole;
let AccountRoleGuard = class AccountRoleGuard {
    constructor(reflector, accountsService) {
        this.reflector = reflector;
        this.accountsService = accountsService;
    }
    async canActivate(context) {
        const requiredRole = this.reflector.getAllAndOverride(exports.REQUIRED_ROLE_KEY, [context.getHandler(), context.getClass()]);
        if (!requiredRole) {
            return true;
        }
        const request = context.switchToHttp().getRequest();
        const userId = request.user?.id;
        const accountId = request.accountId;
        if (!userId || !accountId) {
            throw new common_1.ForbiddenException('Account context required');
        }
        await this.accountsService.validateAccess(accountId, userId, requiredRole);
        return true;
    }
};
exports.AccountRoleGuard = AccountRoleGuard;
exports.AccountRoleGuard = AccountRoleGuard = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [core_1.Reflector,
        accounts_service_1.AccountsService])
], AccountRoleGuard);
//# sourceMappingURL=account-role.guard.js.map