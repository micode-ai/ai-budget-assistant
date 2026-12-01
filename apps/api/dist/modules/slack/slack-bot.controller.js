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
var SlackBotController_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SlackBotController = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const slack_bot_service_1 = require("./slack-bot.service");
const verify_signature_1 = require("./helpers/verify-signature");
let SlackBotController = SlackBotController_1 = class SlackBotController {
    constructor(botService, config) {
        this.botService = botService;
        this.logger = new common_1.Logger(SlackBotController_1.name);
        this.signingSecret = config.get('SLACK_SIGNING_SECRET') || '';
    }
    verify(req) {
        const rawBody = req.rawBody;
        const ts = req.headers['x-slack-request-timestamp'];
        const sig = req.headers['x-slack-signature'];
        return Boolean(rawBody) && (0, verify_signature_1.verifySlackSignature)(rawBody, ts, sig, this.signingSecret);
    }
    async events(req, res) {
        if (!this.verify(req)) {
            this.logger.warn('Rejected /slack/events: invalid signature');
            res.status(401).send();
            return;
        }
        const body = req.body;
        if (body?.type === 'url_verification') {
            res.status(200).send(body.challenge);
            return;
        }
        res.sendStatus(200);
        if (body?.type === 'event_callback') {
            this.botService.handleEvent(body).catch((err) => {
                this.logger.error(`handleEvent error: ${err instanceof Error ? err.stack || err.message : err}`);
            });
        }
    }
    async interactivity(req, res) {
        if (!this.verify(req)) {
            this.logger.warn('Rejected /slack/interactivity: invalid signature');
            res.status(401).send();
            return;
        }
        res.sendStatus(200);
        try {
            const payload = JSON.parse(req.body.payload || '{}');
            this.botService.handleInteractivity(payload).catch((err) => {
                this.logger.error(`handleInteractivity error: ${err instanceof Error ? err.stack || err.message : err}`);
            });
        }
        catch (err) {
            this.logger.error(`Failed to parse interactivity payload: ${err}`);
        }
    }
};
exports.SlackBotController = SlackBotController;
__decorate([
    (0, common_1.Post)('events'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], SlackBotController.prototype, "events", null);
__decorate([
    (0, common_1.Post)('interactivity'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], SlackBotController.prototype, "interactivity", null);
exports.SlackBotController = SlackBotController = SlackBotController_1 = __decorate([
    (0, common_1.Controller)('slack'),
    __metadata("design:paramtypes", [slack_bot_service_1.SlackBotService,
        config_1.ConfigService])
], SlackBotController);
//# sourceMappingURL=slack-bot.controller.js.map