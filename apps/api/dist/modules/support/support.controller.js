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
exports.SupportController = void 0;
const common_1 = require("@nestjs/common");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const support_service_1 = require("./support.service");
const dto_1 = require("./dto");
let SupportController = class SupportController {
    constructor(service) {
        this.service = service;
    }
    getThread(req, query) {
        return this.service.getThreadForUser(req.user.id, query.before, query.limit);
    }
    send(req, dto) {
        return this.service.sendUserMessage(req.user.id, dto);
    }
    async markRead(req) {
        await this.service.markReadByUser(req.user.id);
    }
    async update(req, dto) {
        await this.service.setAutoTranslate(req.user.id, dto.autoTranslate);
    }
};
exports.SupportController = SupportController;
__decorate([
    (0, common_1.Get)('thread'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.SupportThreadQueryDto]),
    __metadata("design:returntype", Promise)
], SupportController.prototype, "getThread", null);
__decorate([
    (0, common_1.Post)('messages'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.SendSupportMessageDto]),
    __metadata("design:returntype", Promise)
], SupportController.prototype, "send", null);
__decorate([
    (0, common_1.Post)('thread/read'),
    (0, common_1.HttpCode)(204),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], SupportController.prototype, "markRead", null);
__decorate([
    (0, common_1.Patch)('thread'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.UpdateSupportThreadDto]),
    __metadata("design:returntype", Promise)
], SupportController.prototype, "update", null);
exports.SupportController = SupportController = __decorate([
    (0, common_1.Controller)('support'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __metadata("design:paramtypes", [support_service_1.SupportService])
], SupportController);
//# sourceMappingURL=support.controller.js.map