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
var CategorizeHandler_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.CategorizeHandler = void 0;
const common_1 = require("@nestjs/common");
const ioredis_1 = require("ioredis");
const categorize_bot_service_1 = require("../../ai/services/categorize-bot.service");
const slack_client_service_1 = require("../slack-client.service");
const types_1 = require("../types");
const i18n_1 = require("../helpers/i18n");
const SESSION_TTL_SEC = 1800;
const sessionKey = (slackUserId) => `slack:catz:${slackUserId}`;
let CategorizeHandler = CategorizeHandler_1 = class CategorizeHandler {
    constructor(categorizeBotService, slackClient, redis) {
        this.categorizeBotService = categorizeBotService;
        this.slackClient = slackClient;
        this.redis = redis;
        this.logger = new common_1.Logger(CategorizeHandler_1.name);
    }
    async handle(userState) {
        try {
            const { channel, language: lang, accountRole, accountId } = userState;
            const teamId = userState.slackTeamId;
            if (accountRole === 'viewer') {
                await this.slackClient.sendText(teamId, channel, (0, i18n_1.t)('viewerRestricted', lang));
                return;
            }
            const plan = await this.categorizeBotService.buildPlan(accountId);
            if (plan.steps.length === 0) {
                await this.slackClient.sendText(teamId, channel, (0, i18n_1.t)('categorizeNothingToDo', lang));
                return;
            }
            const session = {
                accountId,
                steps: plan.steps,
                cursor: 0,
                totalCandidates: plan.totalCandidates,
                appliedGroups: 0,
                appliedExpenses: 0,
            };
            await this.redis.set(sessionKey(userState.slackUserId), JSON.stringify(session), 'EX', SESSION_TTL_SEC);
            let intro = (0, i18n_1.t)('categorizeIntro', lang, {
                groups: String(plan.steps.length),
                count: String(plan.totalCandidates),
            });
            if (plan.limitReached)
                intro += (0, i18n_1.t)('categorizeLimitNote', lang);
            await this.slackClient.sendText(teamId, channel, intro);
            await this.presentStep(userState, session);
        }
        catch (error) {
            this.logger.error(`Error in categorize command: ${error}`);
            await this.slackClient.sendText(userState.slackTeamId, userState.channel, (0, i18n_1.t)('somethingWrong', userState.language));
        }
    }
    async handleYes(stepIndex, userState) {
        await this.handleStep(stepIndex, 'apply', userState);
    }
    async handleNo(stepIndex, userState) {
        await this.handleStep(stepIndex, 'skip', userState);
    }
    async handleStop(stepIndex, userState) {
        await this.handleStep(stepIndex, 'stop', userState);
    }
    async handleStep(stepIndex, action, userState) {
        try {
            const { channel, language: lang, userId } = userState;
            const teamId = userState.slackTeamId;
            const key = sessionKey(userState.slackUserId);
            const raw = await this.redis.get(key);
            const session = raw ? JSON.parse(raw) : null;
            if (!session || session.cursor !== stepIndex) {
                await this.slackClient.sendText(teamId, channel, (0, i18n_1.t)('categorizeAlreadyHandled', lang));
                return;
            }
            const step = session.steps[session.cursor];
            if (action === 'stop') {
                await this.finish(userState, session, 'categorizeStoppedSummary');
                await this.redis.del(key);
                return;
            }
            if (action === 'apply') {
                const { categoryName, count } = await this.categorizeBotService.applyStep(session.accountId, userId, step);
                session.appliedGroups += 1;
                session.appliedExpenses += count;
                await this.slackClient.sendText(teamId, channel, (0, i18n_1.t)('categorizeApplied', lang, { count: String(count), name: categoryName }));
            }
            else {
                await this.slackClient.sendText(teamId, channel, (0, i18n_1.t)('categorizeSkipped', lang, { name: step.name }));
            }
            session.cursor += 1;
            if (session.cursor >= session.steps.length) {
                await this.finish(userState, session, 'categorizeDone');
                await this.redis.del(key);
                return;
            }
            await this.redis.set(key, JSON.stringify(session), 'EX', SESSION_TTL_SEC);
            await this.presentStep(userState, session);
        }
        catch (error) {
            this.logger.error(`Error handling categorize step: ${error}`);
            await this.slackClient.sendText(userState.slackTeamId, userState.channel, (0, i18n_1.t)('somethingWrong', userState.language));
        }
    }
    async presentStep(userState, session) {
        const { channel, language: lang } = userState;
        const teamId = userState.slackTeamId;
        const step = session.steps[session.cursor];
        const key = step.isNew ? 'categorizeGroupPromptNew' : 'categorizeGroupPromptExisting';
        const text = (0, i18n_1.t)(key, lang, { count: String(step.expenseIds.length), name: step.name });
        const n = session.cursor;
        await this.slackClient.sendButtons(teamId, channel, text, [
            { id: `catz_y:${n}`, title: (0, i18n_1.t)('categorizeYesBtn', lang) },
            { id: `catz_n:${n}`, title: (0, i18n_1.t)('categorizeNoBtn', lang) },
            { id: `catz_s:${n}`, title: (0, i18n_1.t)('categorizeStopBtn', lang) },
        ]);
    }
    async finish(userState, session, key) {
        const remaining = session.totalCandidates - session.appliedExpenses;
        await this.slackClient.sendText(userState.slackTeamId, userState.channel, (0, i18n_1.t)(key, userState.language, {
            appliedExpenses: String(session.appliedExpenses),
            appliedGroups: String(session.appliedGroups),
            remaining: String(Math.max(0, remaining)),
        }));
    }
};
exports.CategorizeHandler = CategorizeHandler;
exports.CategorizeHandler = CategorizeHandler = CategorizeHandler_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(2, (0, common_1.Inject)(types_1.SLACK_REDIS)),
    __metadata("design:paramtypes", [categorize_bot_service_1.CategorizeBotService,
        slack_client_service_1.SlackClientService,
        ioredis_1.default])
], CategorizeHandler);
//# sourceMappingURL=categorize.handler.js.map