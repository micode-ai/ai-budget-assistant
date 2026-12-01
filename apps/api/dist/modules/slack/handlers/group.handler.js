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
Object.defineProperty(exports, "__esModule", { value: true });
exports.GroupHandler = void 0;
const common_1 = require("@nestjs/common");
const group_bot_service_1 = require("../../groups/group-bot.service");
const slack_client_service_1 = require("../slack-client.service");
const i18n_1 = require("../helpers/i18n");
const escapeSlack = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const PLATFORM = { keyPrefix: 'slack:grp', t: i18n_1.t, escape: escapeSlack, command: 'group' };
let GroupHandler = class GroupHandler {
    constructor(groupBot, client) {
        this.groupBot = groupBot;
        this.client = client;
    }
    async handle(args, messageTs, userState) {
        const messageKey = `${userState.slackTeamId}:${userState.channel}:${messageTs}`;
        await this.send(await this.groupBot.start(PLATFORM, this.caller(userState), args, messageKey), userState);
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
        const { slackTeamId: teamId, channel } = userState;
        if (reply.kind === 'picker') {
            await this.client.sendSelect(teamId, channel, reply.text, `gp:${reply.draftId}`, reply.buttonLabel, reply.options.map((o) => ({ value: String(o.index), label: o.label })));
            return;
        }
        if (reply.kind === 'confirm') {
            await this.client.sendButtons(teamId, channel, reply.text, [
                { id: `gc:${reply.draftId}`, title: reply.confirmLabel },
                { id: `gx:${reply.draftId}`, title: reply.cancelLabel },
            ]);
            return;
        }
        await this.client.sendText(teamId, channel, reply.text);
    }
};
exports.GroupHandler = GroupHandler;
exports.GroupHandler = GroupHandler = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [group_bot_service_1.GroupBotService,
        slack_client_service_1.SlackClientService])
], GroupHandler);
//# sourceMappingURL=group.handler.js.map