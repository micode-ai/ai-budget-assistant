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
exports.InboundMailController = void 0;
const common_1 = require("@nestjs/common");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const account_role_guard_1 = require("../accounts/guards/account-role.guard");
const ai_usage_guard_1 = require("../subscriptions/guards/ai-usage.guard");
const track_ai_usage_decorator_1 = require("../subscriptions/decorators/track-ai-usage.decorator");
const inbound_mail_enabled_guard_1 = require("./guards/inbound-mail-enabled.guard");
const inbound_mail_address_service_1 = require("./inbound-mail-address.service");
const inbound_receipt_service_1 = require("./inbound-receipt.service");
const dto_1 = require("./dto");
let InboundMailController = class InboundMailController {
    constructor(addresses, receipts) {
        this.addresses = addresses;
        this.receipts = receipts;
    }
    getAddress(req) {
        return this.addresses.get(req.user.id);
    }
    createAddress(req) {
        return this.addresses.create(req.accountId, req.user.id);
    }
    setTarget(req, body) {
        const parsed = dto_1.PatchAddressBodySchema.safeParse(body);
        if (!parsed.success)
            throw new common_1.BadRequestException('targetAccountId is required');
        return this.addresses.setTarget(req.user.id, parsed.data.targetAccountId);
    }
    rotate(req) {
        return this.addresses.rotate(req.user.id);
    }
    async disable(req) {
        await this.addresses.disable(req.user.id);
    }
    list(req, query) {
        const parsed = dto_1.ListQuerySchema.safeParse(query);
        if (!parsed.success)
            throw new common_1.BadRequestException('status must be pending or handled');
        return this.receipts.list(req.accountId, req.user.id, parsed.data.status);
    }
    count(req) {
        return this.receipts.countPending(req.accountId, req.user.id);
    }
    detail(req, id) {
        return this.receipts.detail(req.accountId, req.user.id, id);
    }
    async document(req, id, res) {
        const doc = await this.receipts.document(req.accountId, req.user.id, id);
        res.setHeader('Content-Type', doc.mimeType);
        res.setHeader('Content-Disposition', 'inline');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
        res.setHeader('Cache-Control', 'private, no-store');
        res.send(doc.body);
    }
    async confirm(req, id, body) {
        const parsed = dto_1.ConfirmBodySchema.safeParse(body);
        if (!parsed.success)
            throw new common_1.BadRequestException('expenseId is required');
        await this.receipts.confirm(req.accountId, req.user.id, id, parsed.data.expenseId);
    }
    async dismiss(req, id) {
        await this.receipts.dismiss(req.accountId, req.user.id, id);
    }
    retry(req, id) {
        return this.receipts.retry(req.accountId, req.user.id, id);
    }
};
exports.InboundMailController = InboundMailController;
__decorate([
    (0, common_1.Get)('inbound-mail/address'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], InboundMailController.prototype, "getAddress", null);
__decorate([
    (0, common_1.Post)('inbound-mail/address'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], InboundMailController.prototype, "createAddress", null);
__decorate([
    (0, common_1.Patch)('inbound-mail/address'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], InboundMailController.prototype, "setTarget", null);
__decorate([
    (0, common_1.Post)('inbound-mail/address/rotate'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], InboundMailController.prototype, "rotate", null);
__decorate([
    (0, common_1.Delete)('inbound-mail/address'),
    (0, common_1.HttpCode)(204),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], InboundMailController.prototype, "disable", null);
__decorate([
    (0, common_1.Get)('inbound-receipts'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], InboundMailController.prototype, "list", null);
__decorate([
    (0, common_1.Get)('inbound-receipts/count'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], InboundMailController.prototype, "count", null);
__decorate([
    (0, common_1.Get)('inbound-receipts/:id'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], InboundMailController.prototype, "detail", null);
__decorate([
    (0, common_1.Get)('inbound-receipts/:id/document'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", Promise)
], InboundMailController.prototype, "document", null);
__decorate([
    (0, common_1.Post)('inbound-receipts/:id/confirm'),
    (0, common_1.HttpCode)(204),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", Promise)
], InboundMailController.prototype, "confirm", null);
__decorate([
    (0, common_1.Post)('inbound-receipts/:id/dismiss'),
    (0, common_1.HttpCode)(204),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], InboundMailController.prototype, "dismiss", null);
__decorate([
    (0, common_1.Post)('inbound-receipts/:id/retry'),
    (0, common_1.HttpCode)(200),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard(), ai_usage_guard_1.AiUsageGuard),
    (0, track_ai_usage_decorator_1.TrackAiUsage)('ocr', 2.0),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], InboundMailController.prototype, "retry", null);
exports.InboundMailController = InboundMailController = __decorate([
    (0, common_1.Controller)(),
    (0, common_1.UseGuards)(inbound_mail_enabled_guard_1.InboundMailEnabledGuard, jwt_auth_guard_1.JwtAuthGuard, account_context_middleware_1.AccountContextGuard),
    __metadata("design:paramtypes", [inbound_mail_address_service_1.InboundMailAddressService,
        inbound_receipt_service_1.InboundReceiptService])
], InboundMailController);
//# sourceMappingURL=inbound-mail.controller.js.map