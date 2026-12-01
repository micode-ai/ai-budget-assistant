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
var WhatsAppChartSender_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.WhatsAppChartSender = void 0;
exports.waPickerId = waPickerId;
const common_1 = require("@nestjs/common");
const chart_sender_registry_1 = require("../../charts/chart-sender.registry");
const whatsapp_client_service_1 = require("../whatsapp-client.service");
const i18n_1 = require("../helpers/i18n");
function waPickerId(kind, buttonId) {
    if (kind === 'g')
        return `sg--${buttonId.slice(1).replace(/:/g, '--')}`;
    return `st--${kind}--${buttonId.replace(/:/g, '--')}`;
}
let WhatsAppChartSender = WhatsAppChartSender_1 = class WhatsAppChartSender {
    constructor(registry, client) {
        this.registry = registry;
        this.client = client;
        this.channel = 'whatsapp';
        this.logger = new common_1.Logger(WhatsAppChartSender_1.name);
    }
    onModuleInit() {
        this.registry.register(this);
    }
    async sendChart(target, png, caption, buttons, lang) {
        const mediaId = await this.client.uploadMedia(png, 'image/png', 'chart.png');
        await this.client.sendImage(target, mediaId, caption);
        await this.sendPicker(target, buttons, lang);
    }
    async sendPicker(target, buttons, lang, opts = {}) {
        const flat = buttons.flat();
        const types = flat.filter((b) => b.kind === 'type');
        const otherGroups = flat.filter((b) => b.kind === 'group' && !b.selected);
        const periods = flat.filter((b) => b.kind === 'period');
        const pickType = (0, i18n_1.t)('chartPickType', lang);
        const pickPeriod = (0, i18n_1.t)('chartPickPeriod', lang);
        try {
            await this.client.sendList(target, pickType, pickType, [
                ...types.map((b) => ({ id: waPickerId('t', b.id), title: b.label })),
                ...otherGroups.map((b) => ({ id: waPickerId('g', b.id), title: `→ ${b.label}` })),
            ]);
            if (opts.typesOnly)
                return;
            await this.client.sendList(target, pickPeriod, pickPeriod, periods.map((b) => ({ id: waPickerId('p', b.id), title: b.label })));
        }
        catch (err) {
            this.logger.warn(`stats picker lists failed after the image was sent: ${err instanceof Error ? err.message : err}`);
        }
    }
    async sendText(target, text) {
        await this.client.sendText(target, text);
    }
};
exports.WhatsAppChartSender = WhatsAppChartSender;
exports.WhatsAppChartSender = WhatsAppChartSender = WhatsAppChartSender_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [chart_sender_registry_1.ChartSenderRegistry,
        whatsapp_client_service_1.WhatsAppClientService])
], WhatsAppChartSender);
//# sourceMappingURL=whatsapp-chart.sender.js.map