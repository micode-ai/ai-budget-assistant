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
var SupportTelegramController_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SupportTelegramController = void 0;
const common_1 = require("@nestjs/common");
const cache_service_1 = require("../../common/cache/cache.service");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const support_telegram_service_1 = require("./support-telegram.service");
const DEDUP_TTL_SEC = 86400;
let SupportTelegramController = SupportTelegramController_1 = class SupportTelegramController {
    constructor(service, cache) {
        this.service = service;
        this.cache = cache;
        this.logger = new common_1.Logger(SupportTelegramController_1.name);
    }
    async handleWebhook(req, res) {
        if (!this.service.verifySecret(req.headers['x-telegram-bot-api-secret-token'])) {
            res.sendStatus(403);
            return;
        }
        res.sendStatus(200);
        const updateId = req.body?.update_id;
        if (typeof updateId === 'number') {
            try {
                const first = await this.cache.setIfAbsentStrict(`support-tg:update:${updateId}`, DEDUP_TTL_SEC);
                if (!first)
                    return;
            }
            catch (err) {
                this.logger.warn(`Support Telegram dedup unavailable: ${err.message}`);
            }
        }
        await this.service
            .handleUpdate(req.body)
            .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'SupportTelegramController.handleWebhook'));
    }
};
exports.SupportTelegramController = SupportTelegramController;
__decorate([
    (0, common_1.Post)('webhook'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], SupportTelegramController.prototype, "handleWebhook", null);
exports.SupportTelegramController = SupportTelegramController = SupportTelegramController_1 = __decorate([
    (0, common_1.Controller)('support-telegram'),
    __metadata("design:paramtypes", [support_telegram_service_1.SupportTelegramService,
        cache_service_1.CacheService])
], SupportTelegramController);
//# sourceMappingURL=support-telegram.controller.js.map