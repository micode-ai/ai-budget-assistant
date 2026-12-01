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
var GroupHandler_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.GroupHandler = exports.escapeWhatsApp = void 0;
const common_1 = require("@nestjs/common");
const group_bot_service_1 = require("../../groups/group-bot.service");
const whatsapp_client_service_1 = require("../whatsapp-client.service");
const i18n_1 = require("../helpers/i18n");
const escapeWhatsApp = (s) => s
    .replace(/[*_~`]/g, (c) => `${c}\u200d`)
    .replace(/:\/\//g, '://\u200d')
    .replace(/www\./gi, (m) => `${m}\u200d`);
exports.escapeWhatsApp = escapeWhatsApp;
const PLATFORM = { keyPrefix: 'wa:grp', t: i18n_1.t, escape: exports.escapeWhatsApp, command: 'group' };
let GroupHandler = GroupHandler_1 = class GroupHandler {
    constructor(groupBot, client) {
        this.groupBot = groupBot;
        this.client = client;
        this.logger = new common_1.Logger(GroupHandler_1.name);
    }
    async handle(args, messageId, userState) {
        const reply = await this.groupBot.start(PLATFORM, this.caller(userState), args, messageId);
        await this.send(reply, userState);
    }
    async handlePick(payload, userState) {
        const [draftId, index] = payload.split(':');
        await this.send(await this.groupBot.pick(PLATFORM, this.caller(userState), draftId ?? '', index ?? ''), userState);
    }
    async handleConfirm(draftId, userState) {
        await this.send(await this.groupBot.confirm(PLATFORM, this.caller(userState), draftId), userState);
    }
    async handleCancel(draftId, userState) {
        await this.send(await this.groupBot.cancel(PLATFORM, this.caller(userState), draftId), userState);
    }
    caller(userState) {
        return { userId: userState.userId, language: userState.language };
    }
    async send(reply, userState) {
        const to = userState.waPhoneNumber;
        if (reply.kind === 'picker') {
            await this.client.sendList(to, reply.text, reply.buttonLabel, reply.options.map((o) => ({ id: `gp--${reply.draftId}:${o.index}`, title: o.label })));
            return;
        }
        if (reply.kind === 'confirm') {
            await this.client.sendButtons(to, reply.text, [
                { id: `gc--${reply.draftId}`, title: reply.confirmLabel },
                { id: `gx--${reply.draftId}`, title: reply.cancelLabel },
            ]);
            return;
        }
        await this.client.sendText(to, reply.text);
    }
};
exports.GroupHandler = GroupHandler;
exports.GroupHandler = GroupHandler = GroupHandler_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [group_bot_service_1.GroupBotService,
        whatsapp_client_service_1.WhatsAppClientService])
], GroupHandler);
//# sourceMappingURL=group.handler.js.map