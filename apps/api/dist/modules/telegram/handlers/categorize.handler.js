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
var CategorizeHandler_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.CategorizeHandler = void 0;
const common_1 = require("@nestjs/common");
const telegraf_1 = require("telegraf");
const categorize_bot_service_1 = require("../../ai/services/categorize-bot.service");
const cache_service_1 = require("../../../common/cache/cache.service");
const i18n_1 = require("../helpers/i18n");
const SESSION_TTL_SEC = 1800;
const sessionKey = (telegramUserId) => `telegram:catz:${telegramUserId}`;
let CategorizeHandler = CategorizeHandler_1 = class CategorizeHandler {
    constructor(categorizeBotService, cache) {
        this.categorizeBotService = categorizeBotService;
        this.cache = cache;
        this.logger = new common_1.Logger(CategorizeHandler_1.name);
    }
    async handle(ctx) {
        try {
            const state = ctx.userState;
            if (!state) {
                await ctx.reply((0, i18n_1.t)('linkFirst', ctx.from?.language_code), { parse_mode: 'HTML' });
                return;
            }
            const { language: lang, accountRole, accountId, telegramUserId } = state;
            if (accountRole === 'viewer') {
                await ctx.reply((0, i18n_1.t)('viewerRestricted', lang));
                return;
            }
            const plan = await this.categorizeBotService.buildPlan(accountId);
            if (plan.steps.length === 0) {
                await ctx.reply((0, i18n_1.t)('categorizeNothingToDo', lang));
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
            await this.cache.set(sessionKey(telegramUserId), session, SESSION_TTL_SEC);
            let intro = (0, i18n_1.t)('categorizeIntro', lang, {
                groups: String(plan.steps.length),
                count: String(plan.totalCandidates),
            });
            if (plan.limitReached)
                intro += (0, i18n_1.t)('categorizeLimitNote', lang);
            await ctx.reply(intro, { parse_mode: 'HTML' });
            await this.presentStep(ctx, lang, session);
        }
        catch (error) {
            this.logger.error(`Error in /categorize: ${error}`);
            await ctx.reply((0, i18n_1.t)('somethingWrong', ctx.userState?.language));
        }
    }
    async handleYes(ctx, stepIndex) {
        await this.handleStep(ctx, stepIndex, 'apply');
    }
    async handleNo(ctx, stepIndex) {
        await this.handleStep(ctx, stepIndex, 'skip');
    }
    async handleStop(ctx, stepIndex) {
        await this.handleStep(ctx, stepIndex, 'stop');
    }
    async handleStep(ctx, stepIndex, action) {
        try {
            const state = ctx.userState;
            if (!state) {
                await ctx.answerCbQuery();
                return;
            }
            const { language: lang, telegramUserId, userId } = state;
            const key = sessionKey(telegramUserId);
            const session = await this.cache.get(key);
            if (!session || session.cursor !== stepIndex) {
                await ctx.answerCbQuery();
                await ctx.reply((0, i18n_1.t)('categorizeAlreadyHandled', lang));
                return;
            }
            await ctx.answerCbQuery();
            const step = session.steps[session.cursor];
            if (action === 'stop') {
                await this.finish(ctx, lang, session, 'categorizeStoppedSummary');
                await this.cache.del(key);
                return;
            }
            if (action === 'apply') {
                const { categoryName, count } = await this.categorizeBotService.applyStep(session.accountId, userId, step);
                session.appliedGroups += 1;
                session.appliedExpenses += count;
                await ctx.reply((0, i18n_1.t)('categorizeApplied', lang, { count: String(count), name: categoryName }), {
                    parse_mode: 'HTML',
                });
            }
            else {
                await ctx.reply((0, i18n_1.t)('categorizeSkipped', lang, { name: step.name }), { parse_mode: 'HTML' });
            }
            session.cursor += 1;
            if (session.cursor >= session.steps.length) {
                await this.finish(ctx, lang, session, 'categorizeDone');
                await this.cache.del(key);
                return;
            }
            await this.cache.set(key, session, SESSION_TTL_SEC);
            await this.presentStep(ctx, lang, session);
        }
        catch (error) {
            this.logger.error(`Error handling categorize step: ${error}`);
            await ctx.reply((0, i18n_1.t)('somethingWrong', ctx.userState?.language));
        }
    }
    async presentStep(ctx, lang, session) {
        const step = session.steps[session.cursor];
        const key = step.isNew ? 'categorizeGroupPromptNew' : 'categorizeGroupPromptExisting';
        const text = (0, i18n_1.t)(key, lang, { count: String(step.expenseIds.length), name: step.name });
        const n = session.cursor;
        await ctx.reply(text, {
            parse_mode: 'HTML',
            ...telegraf_1.Markup.inlineKeyboard([
                [
                    telegraf_1.Markup.button.callback((0, i18n_1.t)('categorizeYesBtn', lang), `catz_y:${n}`),
                    telegraf_1.Markup.button.callback((0, i18n_1.t)('categorizeNoBtn', lang), `catz_n:${n}`),
                    telegraf_1.Markup.button.callback((0, i18n_1.t)('categorizeStopBtn', lang), `catz_s:${n}`),
                ],
            ]),
        });
    }
    async finish(ctx, lang, session, key) {
        const remaining = session.totalCandidates - session.appliedExpenses;
        await ctx.reply((0, i18n_1.t)(key, lang, {
            appliedExpenses: String(session.appliedExpenses),
            appliedGroups: String(session.appliedGroups),
            remaining: String(Math.max(0, remaining)),
        }));
    }
};
exports.CategorizeHandler = CategorizeHandler;
exports.CategorizeHandler = CategorizeHandler = CategorizeHandler_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [categorize_bot_service_1.CategorizeBotService,
        cache_service_1.CacheService])
], CategorizeHandler);
//# sourceMappingURL=categorize.handler.js.map