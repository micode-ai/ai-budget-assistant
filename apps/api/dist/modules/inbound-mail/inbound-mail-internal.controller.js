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
exports.InboundMailInternalController = void 0;
const common_1 = require("@nestjs/common");
const internal_secret_guard_1 = require("./guards/internal-secret.guard");
const inbound_mail_address_service_1 = require("./inbound-mail-address.service");
const inbound_receipt_service_1 = require("./inbound-receipt.service");
const dto_1 = require("./dto");
let InboundMailInternalController = class InboundMailInternalController {
    constructor(addresses, receipts) {
        this.addresses = addresses;
        this.receipts = receipts;
    }
    async rcpt(body) {
        const parsed = dto_1.RcptRequestSchema.safeParse(body);
        if (!parsed.success)
            throw new common_1.BadRequestException('Invalid request');
        return { result: await this.addresses.checkRcpt(parsed.data.token.toLowerCase(), parsed.data.remoteIp) };
    }
    messages(body) {
        return this.receipts.ingest(body);
    }
};
exports.InboundMailInternalController = InboundMailInternalController;
__decorate([
    (0, common_1.Post)('rcpt'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], InboundMailInternalController.prototype, "rcpt", null);
__decorate([
    (0, common_1.Post)('messages'),
    (0, common_1.HttpCode)(202),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], InboundMailInternalController.prototype, "messages", null);
exports.InboundMailInternalController = InboundMailInternalController = __decorate([
    (0, common_1.Controller)('internal/inbound-mail'),
    (0, common_1.UseGuards)(internal_secret_guard_1.InternalSecretGuard),
    __metadata("design:paramtypes", [inbound_mail_address_service_1.InboundMailAddressService,
        inbound_receipt_service_1.InboundReceiptService])
], InboundMailInternalController);
//# sourceMappingURL=inbound-mail-internal.controller.js.map