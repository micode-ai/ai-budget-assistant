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
var SlackChartSender_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SlackChartSender = void 0;
exports.slackPickerId = slackPickerId;
const common_1 = require("@nestjs/common");
const chart_sender_registry_1 = require("../../charts/chart-sender.registry");
const slack_client_service_1 = require("../slack-client.service");
const i18n_1 = require("../helpers/i18n");
const slack_target_1 = require("./slack-target");
function slackPickerId(buttonId) {
    if ((0, chart_sender_registry_1.isGroupButtonId)(buttonId))
        return `sg_${buttonId.slice(1).replace(/:/g, '_')}`;
    return `st_${buttonId.replace(/:/g, '_')}`;
}
let SlackChartSender = SlackChartSender_1 = class SlackChartSender {
    constructor(registry, client) {
        this.registry = registry;
        this.client = client;
        this.channel = 'slack';
        this.logger = new common_1.Logger(SlackChartSender_1.name);
    }
    onModuleInit() {
        this.registry.register(this);
    }
    async sendChart(target, png, caption, buttons, lang) {
        const { teamId, channelId } = SlackChartSender_1.parseTarget(target);
        await this.client.uploadFile(teamId, channelId, png, 'chart.png', caption);
        try {
            await this.postPicker(teamId, channelId, buttons, lang);
        }
        catch (err) {
            this.logger.warn(`stats picker failed after the image was sent: ${err instanceof Error ? err.message : err}`);
        }
    }
    async sendPicker(target, buttons, lang) {
        const { teamId, channelId } = SlackChartSender_1.parseTarget(target);
        await this.postPicker(teamId, channelId, buttons, lang);
    }
    async postPicker(teamId, channelId, buttons, lang) {
        await this.client.sendButtons(teamId, channelId, (0, i18n_1.t)('chartsTitle', lang), buttons.map((row) => row.map((b) => ({ id: slackPickerId(b.id), title: b.label }))));
    }
    async sendText(target, text) {
        const { teamId, channelId } = SlackChartSender_1.parseTarget(target);
        await this.client.sendText(teamId, channelId, text);
    }
    static target(teamId, channelId) {
        return (0, slack_target_1.slackChartTarget)(teamId, channelId);
    }
    static parseTarget(target) {
        const i = target.indexOf(':');
        return { teamId: target.slice(0, i), channelId: target.slice(i + 1) };
    }
};
exports.SlackChartSender = SlackChartSender;
exports.SlackChartSender = SlackChartSender = SlackChartSender_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [chart_sender_registry_1.ChartSenderRegistry,
        slack_client_service_1.SlackClientService])
], SlackChartSender);
//# sourceMappingURL=slack-chart.sender.js.map