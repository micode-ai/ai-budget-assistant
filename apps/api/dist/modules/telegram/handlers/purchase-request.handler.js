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
var PurchaseRequestHandler_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.PurchaseRequestHandler = void 0;
const common_1 = require("@nestjs/common");
const purchase_requests_service_1 = require("../../purchase-requests/purchase-requests.service");
let PurchaseRequestHandler = PurchaseRequestHandler_1 = class PurchaseRequestHandler {
    constructor(purchaseRequestsService) {
        this.purchaseRequestsService = purchaseRequestsService;
        this.logger = new common_1.Logger(PurchaseRequestHandler_1.name);
    }
    async handleCallback(ctx, action, requestId) {
        if (!ctx.userState) {
            await ctx.answerCbQuery('Please link your account first.');
            return;
        }
        const { accountId, userId } = ctx.userState;
        const vote = action === 'pr_approve' ? 'APPROVE' : 'REJECT';
        try {
            await this.purchaseRequestsService.vote(requestId, accountId, userId, { vote });
            const label = vote === 'APPROVE' ? '✅ Approved' : '❌ Rejected';
            await ctx.answerCbQuery(label);
            try {
                const currentText = ctx.callbackQuery?.message?.text ?? '';
                await ctx.editMessageText(`${currentText}\n\n${label}`);
            }
            catch {
            }
        }
        catch (e) {
            this.logger.warn(`Purchase request vote error: ${e.message}`);
            await ctx.answerCbQuery(e.message ?? 'Error');
        }
    }
};
exports.PurchaseRequestHandler = PurchaseRequestHandler;
exports.PurchaseRequestHandler = PurchaseRequestHandler = PurchaseRequestHandler_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [purchase_requests_service_1.PurchaseRequestsService])
], PurchaseRequestHandler);
//# sourceMappingURL=purchase-request.handler.js.map