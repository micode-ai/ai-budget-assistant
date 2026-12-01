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
var StripeWebhookController_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.StripeWebhookController = void 0;
const common_1 = require("@nestjs/common");
const stripe_billing_service_1 = require("./stripe-billing.service");
let StripeWebhookController = StripeWebhookController_1 = class StripeWebhookController {
    constructor(billing) {
        this.billing = billing;
        this.logger = new common_1.Logger(StripeWebhookController_1.name);
    }
    async handleWebhook(req, res) {
        const signature = req.headers['stripe-signature'];
        if (!signature) {
            throw new common_1.BadRequestException('Missing stripe-signature header');
        }
        let event;
        try {
            const rawBody = req.rawBody || req.body;
            event = this.billing.constructWebhookEvent(rawBody, signature);
        }
        catch (err) {
            this.logger.error(`Webhook signature verification failed: ${err.message}`);
            throw new common_1.BadRequestException('Webhook signature verification failed');
        }
        await this.billing.handleWebhookEvent(event);
        res.json({ received: true });
    }
};
exports.StripeWebhookController = StripeWebhookController;
__decorate([
    (0, common_1.Post)('stripe'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], StripeWebhookController.prototype, "handleWebhook", null);
exports.StripeWebhookController = StripeWebhookController = StripeWebhookController_1 = __decorate([
    (0, common_1.Controller)('webhooks'),
    __metadata("design:paramtypes", [stripe_billing_service_1.StripeBillingService])
], StripeWebhookController);
//# sourceMappingURL=stripe-webhook.controller.js.map