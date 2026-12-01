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
var ChartDeliveryService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChartDeliveryService = void 0;
const common_1 = require("@nestjs/common");
const charts_service_1 = require("./charts.service");
const chart_sender_registry_1 = require("./chart-sender.registry");
const picker_tier_1 = require("./picker-tier");
const subscriptions_service_1 = require("../subscriptions/subscriptions.service");
const shared_messages_1 = require("../../common/bot-i18n/shared-messages");
const t = (0, shared_messages_1.createBotT)(shared_messages_1.sharedMessages, { markup: 'html' });
let ChartDeliveryService = ChartDeliveryService_1 = class ChartDeliveryService {
    constructor(charts, registry, subscriptions) {
        this.charts = charts;
        this.registry = registry;
        this.subscriptions = subscriptions;
        this.logger = new common_1.Logger(ChartDeliveryService_1.name);
    }
    async prepare(userId, accountId, req, language, groupIdx) {
        const outcome = await this.charts.getChart(userId, accountId, req);
        if (!outcome.ok)
            return { ok: false, text: (0, shared_messages_1.refusalMessage)(outcome.refusal, language) };
        const tier = await (0, picker_tier_1.resolvePickerTier)(this.subscriptions, userId, this.logger);
        return {
            ok: true,
            png: outcome.png,
            caption: outcome.caption,
            buttons: (0, chart_sender_registry_1.pickerButtons)(language, req, tier, groupIdx),
        };
    }
    async pickerFor(userId, req, language, groupIdx) {
        const tier = await (0, picker_tier_1.resolvePickerTier)(this.subscriptions, userId, this.logger);
        return (0, chart_sender_registry_1.pickerButtons)(language, req, tier, groupIdx);
    }
    async deliverPicker(channel, target, userId, req, language, groupIdx) {
        const sender = this.registry.get(channel);
        if (!sender?.sendPicker) {
            this.logger.warn(`no picker sender registered for ${channel}`);
            return;
        }
        try {
            await sender.sendPicker(target, await this.pickerFor(userId, req, language, groupIdx), language, { typesOnly: true });
        }
        catch (err) {
            this.logger.warn(`chart picker failed: ${err instanceof Error ? err.message : err}`);
        }
    }
    async deliver(channel, target, userId, accountId, req, language) {
        const sender = this.registry.get(channel);
        if (!sender) {
            this.logger.warn(`no chart sender registered for ${channel}`);
            return;
        }
        try {
            const prepared = await this.prepare(userId, accountId, req, language);
            if (!prepared.ok) {
                await sender.sendText(target, prepared.text);
                return;
            }
            await sender.sendChart(target, prepared.png, prepared.caption, prepared.buttons, language);
        }
        catch (err) {
            this.logger.warn(`chat chart failed: ${err instanceof Error ? err.message : err}`);
            try {
                await sender.sendText(target, t('chartRenderFailed', language));
            }
            catch (e) {
                this.logger.warn(`chart failure notice failed: ${e instanceof Error ? e.message : e}`);
            }
        }
    }
};
exports.ChartDeliveryService = ChartDeliveryService;
exports.ChartDeliveryService = ChartDeliveryService = ChartDeliveryService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [charts_service_1.ChartsService,
        chart_sender_registry_1.ChartSenderRegistry,
        subscriptions_service_1.SubscriptionsService])
], ChartDeliveryService);
//# sourceMappingURL=chart-delivery.service.js.map