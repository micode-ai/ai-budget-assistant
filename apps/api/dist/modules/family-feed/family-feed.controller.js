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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.FamilyFeedController = void 0;
const common_1 = require("@nestjs/common");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const family_feed_service_1 = require("./family-feed.service");
const dto_1 = require("./dto");
let FamilyFeedController = class FamilyFeedController {
    constructor(svc) {
        this.svc = svc;
    }
    getFeed(req, limit) {
        return this.svc.getFeed(req.accountId, req.user.id, limit ? Number(limit) : 100);
    }
    react(req, eventId, dto) {
        return this.svc.react(req.accountId, req.user.id, eventId, dto.emoji);
    }
    removeReaction(req, eventId) {
        return this.svc.removeReaction(req.accountId, req.user.id, eventId);
    }
};
exports.FamilyFeedController = FamilyFeedController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('limit')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number]),
    __metadata("design:returntype", void 0)
], FamilyFeedController.prototype, "getFeed", null);
__decorate([
    (0, common_1.Post)(':eventId/react'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('eventId')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.ReactToFeedEventApiDto]),
    __metadata("design:returntype", void 0)
], FamilyFeedController.prototype, "react", null);
__decorate([
    (0, common_1.Delete)(':eventId/react'),
    (0, common_1.HttpCode)(common_1.HttpStatus.NO_CONTENT),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('eventId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], FamilyFeedController.prototype, "removeReaction", null);
exports.FamilyFeedController = FamilyFeedController = __decorate([
    (0, common_1.Controller)('family-feed'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, account_context_middleware_1.AccountContextGuard),
    __metadata("design:paramtypes", [family_feed_service_1.FamilyFeedService])
], FamilyFeedController);
//# sourceMappingURL=family-feed.controller.js.map