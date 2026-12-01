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
var WhatsAppBotController_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.WhatsAppBotController = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const whatsapp_bot_service_1 = require("./whatsapp-bot.service");
const verify_signature_1 = require("./helpers/verify-signature");
let WhatsAppBotController = WhatsAppBotController_1 = class WhatsAppBotController {
    constructor(botService, config) {
        this.botService = botService;
        this.logger = new common_1.Logger(WhatsAppBotController_1.name);
        this.verifyToken = config.get('WHATSAPP_VERIFY_TOKEN') || '';
        this.appSecret = config.get('WHATSAPP_APP_SECRET') || '';
    }
    async verify(mode, token, challenge, res) {
        if (this.verifyToken && mode === 'subscribe' && token === this.verifyToken) {
            res.status(200).send(challenge);
            return;
        }
        res.status(403).send();
    }
    async handle(req, res) {
        const rawBody = req.rawBody;
        const signature = req.headers['x-hub-signature-256'];
        if (!rawBody || !(0, verify_signature_1.verifySignature)(rawBody, signature, this.appSecret)) {
            this.logger.warn('Rejected inbound webhook: invalid signature');
            res.status(401).send();
            return;
        }
        res.sendStatus(200);
        this.botService.handleUpdate(req.body).catch((err) => {
            this.logger.error(`Handler error: ${err instanceof Error ? err.stack || err.message : err}`);
        });
    }
};
exports.WhatsAppBotController = WhatsAppBotController;
__decorate([
    (0, common_1.Get)('webhook'),
    __param(0, (0, common_1.Query)('hub.mode')),
    __param(1, (0, common_1.Query)('hub.verify_token')),
    __param(2, (0, common_1.Query)('hub.challenge')),
    __param(3, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, Object]),
    __metadata("design:returntype", Promise)
], WhatsAppBotController.prototype, "verify", null);
__decorate([
    (0, common_1.Post)('webhook'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], WhatsAppBotController.prototype, "handle", null);
exports.WhatsAppBotController = WhatsAppBotController = WhatsAppBotController_1 = __decorate([
    (0, common_1.Controller)('whatsapp'),
    __metadata("design:paramtypes", [whatsapp_bot_service_1.WhatsAppBotService,
        config_1.ConfigService])
], WhatsAppBotController);
//# sourceMappingURL=whatsapp-bot.controller.js.map