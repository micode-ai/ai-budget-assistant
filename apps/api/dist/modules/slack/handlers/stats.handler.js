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
var StatsHandler_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.StatsHandler = void 0;
const common_1 = require("@nestjs/common");
const chart_delivery_service_1 = require("../../charts/chart-delivery.service");
const chart_sender_registry_1 = require("../../charts/chart-sender.registry");
const fire_and_forget_1 = require("../../../common/utils/fire-and-forget");
const slack_target_1 = require("../charts/slack-target");
const slack_client_service_1 = require("../slack-client.service");
const i18n_1 = require("../helpers/i18n");
let StatsHandler = StatsHandler_1 = class StatsHandler {
    constructor(delivery, client) {
        this.delivery = delivery;
        this.client = client;
        this.logger = new common_1.Logger(StatsHandler_1.name);
    }
    async handle(userState) {
        await this.render(userState, { type: 'spending_period', period: 'this_month' });
    }
    async handleCallback(payload, userState) {
        const [ti, pi] = payload.split('_');
        const type = chart_sender_registry_1.PICKER_TYPES[Number(ti)]?.type;
        const period = chart_sender_registry_1.PICKER_PERIODS[Number(pi)]?.period;
        if (!type || !period) {
            this.logger.warn(`Unknown st callback payload: ${payload}`);
            return;
        }
        await this.render(userState, { type, period });
    }
    async handleGroupCallback(payload, userState) {
        const [gi, ti, pi] = payload.split('_').map((x) => Number(x));
        const type = chart_sender_registry_1.PICKER_TYPES[ti]?.type;
        const period = chart_sender_registry_1.PICKER_PERIODS[pi]?.period;
        if (!chart_sender_registry_1.PICKER_GROUPS[gi] || !type || !period) {
            this.logger.warn(`Unknown sg callback payload: ${payload}`);
            return;
        }
        const { userId, language, slackTeamId, channel } = userState;
        if (!channel.startsWith('D'))
            return;
        await this.delivery.deliverPicker('slack', (0, slack_target_1.slackChartTarget)(slackTeamId, channel), userId, { type, period }, language, gi);
    }
    async render(userState, req) {
        const { userId, accountId, language, slackTeamId, channel } = userState;
        if (!channel.startsWith('D')) {
            await this.client
                .sendText(slackTeamId, channel, (0, i18n_1.t)('statsDmOnly', language))
                .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'StatsHandler.sendDmOnly'));
            return;
        }
        await this.delivery.deliver('slack', (0, slack_target_1.slackChartTarget)(slackTeamId, channel), userId, accountId, req, language);
    }
};
exports.StatsHandler = StatsHandler;
exports.StatsHandler = StatsHandler = StatsHandler_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [chart_delivery_service_1.ChartDeliveryService,
        slack_client_service_1.SlackClientService])
], StatsHandler);
//# sourceMappingURL=stats.handler.js.map