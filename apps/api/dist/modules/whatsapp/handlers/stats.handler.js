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
const whatsapp_client_service_1 = require("../whatsapp-client.service");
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
        const [kind, ti, pi] = payload.split('--');
        const type = chart_sender_registry_1.PICKER_TYPES[Number(ti)]?.type;
        const period = chart_sender_registry_1.PICKER_PERIODS[Number(pi)]?.period;
        if ((kind !== 't' && kind !== 'p') || !type || !period) {
            this.logger.warn(`Unknown st callback payload: ${payload}`);
            return;
        }
        await this.render(userState, { type, period });
    }
    async handleGroupCallback(payload, userState) {
        const [gi, ti, pi] = payload.split('--').map((x) => Number(x));
        const type = chart_sender_registry_1.PICKER_TYPES[ti]?.type;
        const period = chart_sender_registry_1.PICKER_PERIODS[pi]?.period;
        if (!chart_sender_registry_1.PICKER_GROUPS[gi] || !type || !period) {
            this.logger.warn(`Unknown sg callback payload: ${payload}`);
            return;
        }
        const { userId, language, waPhoneNumber } = userState;
        await this.delivery.deliverPicker('whatsapp', waPhoneNumber, userId, { type, period }, language, gi);
    }
    async render(userState, req) {
        const { userId, accountId, language, waPhoneNumber } = userState;
        await this.delivery.deliver('whatsapp', waPhoneNumber, userId, accountId, req, language);
    }
};
exports.StatsHandler = StatsHandler;
exports.StatsHandler = StatsHandler = StatsHandler_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [chart_delivery_service_1.ChartDeliveryService,
        whatsapp_client_service_1.WhatsAppClientService])
], StatsHandler);
//# sourceMappingURL=stats.handler.js.map