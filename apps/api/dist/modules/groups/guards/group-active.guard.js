"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.GroupActiveGuard = void 0;
const common_1 = require("@nestjs/common");
let GroupActiveGuard = class GroupActiveGuard {
    canActivate(context) {
        const req = context.switchToHttp().getRequest();
        if (req.groupMember?.group.status === 'archived') {
            throw new common_1.ForbiddenException({ code: 'GROUP_ARCHIVED', message: 'This group is archived and read-only' });
        }
        return true;
    }
};
exports.GroupActiveGuard = GroupActiveGuard;
exports.GroupActiveGuard = GroupActiveGuard = __decorate([
    (0, common_1.Injectable)()
], GroupActiveGuard);
//# sourceMappingURL=group-active.guard.js.map