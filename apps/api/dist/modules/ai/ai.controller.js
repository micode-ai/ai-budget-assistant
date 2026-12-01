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
Object.defineProperty(exports, "__esModule", { value: true });
exports.AiController = void 0;
const common_1 = require("@nestjs/common");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const account_role_guard_1 = require("../accounts/guards/account-role.guard");
const ai_usage_guard_1 = require("../subscriptions/guards/ai-usage.guard");
const track_ai_usage_decorator_1 = require("../subscriptions/decorators/track-ai-usage.decorator");
const whisper_service_1 = require("./services/whisper.service");
const chat_service_1 = require("./services/chat.service");
const categorization_service_1 = require("./services/categorization.service");
const ocr_service_1 = require("./services/ocr.service");
const receipt_duplicate_service_1 = require("../expenses/receipt-duplicate.service");
const tag_suggestion_service_1 = require("./services/tag-suggestion.service");
const project_suggestion_service_1 = require("./services/project-suggestion.service");
const goal_planner_service_1 = require("./services/goal-planner.service");
const geocoding_service_1 = require("./services/geocoding.service");
const categorize_suggestions_service_1 = require("./services/categorize-suggestions.service");
const categorize_income_suggestions_service_1 = require("./services/categorize-income-suggestions.service");
const sanitize_1 = require("./utils/sanitize");
const price_tag_service_1 = require("./services/price-tag.service");
const usage_tracking_service_1 = require("../subscriptions/usage-tracking.service");
const prisma_service_1 = require("../../database/prisma.service");
const model_resolver_1 = require("./services/model-resolver");
const dto_1 = require("./dto");
let AiController = class AiController {
    constructor(whisperService, chatService, categorizationService, ocrService, tagSuggestionService, projectSuggestionService, goalPlannerService, geocodingService, categorizeSuggestionsService, categorizeIncomeSuggestionsService, receiptDuplicates, priceTagService, subscriptionsService, prisma) {
        this.whisperService = whisperService;
        this.chatService = chatService;
        this.categorizationService = categorizationService;
        this.ocrService = ocrService;
        this.tagSuggestionService = tagSuggestionService;
        this.projectSuggestionService = projectSuggestionService;
        this.goalPlannerService = goalPlannerService;
        this.geocodingService = geocodingService;
        this.categorizeSuggestionsService = categorizeSuggestionsService;
        this.categorizeIncomeSuggestionsService = categorizeIncomeSuggestionsService;
        this.receiptDuplicates = receiptDuplicates;
        this.priceTagService = priceTagService;
        this.subscriptionsService = subscriptionsService;
        this.prisma = prisma;
    }
    async geocodeSearch(q, lat, lng) {
        const latN = lat !== undefined ? parseFloat(lat) : NaN;
        const lngN = lng !== undefined ? parseFloat(lng) : NaN;
        const origin = Number.isFinite(latN) && Number.isFinite(lngN) ? { lat: latN, lng: lngN } : undefined;
        const results = await this.geocodingService.search(typeof q === 'string' ? q : '', origin);
        return { results };
    }
    async transcribe(body) {
        const buffer = Buffer.from(body.audio, 'base64');
        return this.whisperService.transcribe(buffer, body.language);
    }
    async parseExpense(req, body) {
        return this.categorizationService.parseExpenseFromText(body.text, req.user.id, req.accountId);
    }
    async parseIncome(req, body) {
        return this.categorizationService.parseIncomeFromText(body.text, req.user.id, req.accountId);
    }
    async categorize(req, body) {
        return this.categorizationService.categorize(body.description, req.user.id, req.accountId);
    }
    async chat(req, body) {
        return this.chatService.chat(req.user.id, body.message, body.conversationId, req.accountId, undefined, req.accountRole, req.user.name ?? null, body.mentions, body.isShared);
    }
    async confirmAction(req, body) {
        return this.chatService.confirmAction(req.user.id, body.conversationId, body.actionId, req.accountId);
    }
    async rejectAction(req, body) {
        return this.chatService.rejectAction(req.user.id, body.conversationId, body.actionId, body.reason, req.accountId);
    }
    async getConversations(req) {
        return this.chatService.getConversations(req.user.id, req.accountId);
    }
    async getConversationMessages(req, id) {
        return this.chatService.getConversationMessages(req.user.id, id, req.accountId);
    }
    async pollConversation(req, id, since) {
        return this.chatService.pollMessages(req.user.id, id, req.accountId, since);
    }
    async setConversationShared(req, id, body) {
        return this.chatService.setConversationShared(req.user.id, id, req.accountId, req.accountRole, body.isShared);
    }
    async renameConversation(req, id, dto) {
        return this.chatService.renameConversation(req.user.id, id, req.accountId, dto.title);
    }
    async deleteConversation(req, id) {
        await this.chatService.deleteConversation(req.user.id, id, req.accountId);
    }
    async setConversationPinned(req, id, body) {
        return this.chatService.setConversationPinned(req.user.id, id, req.accountId, body.pinned);
    }
    async findReceiptDuplicate(req, fingerprint) {
        return { duplicate: await this.receiptDuplicates.findByFingerprint(req.accountId, fingerprint ?? '') };
    }
    async userAiModel(userId) {
        const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { aiModel: true } });
        return user?.aiModel ?? undefined;
    }
    async refundScanCharge(req, knownModel) {
        const aiModel = knownModel ?? (await this.userAiModel(req.user.id));
        await this.subscriptionsService.refundAiUsage(req.user.id, 'ocr', 2.0 * (0, model_resolver_1.getAiCostMultiplier)(aiModel), req.accountId);
    }
    async scanReceipt(req, body) {
        const parsed = sanitize_1.ScanReceiptRequestSchema.safeParse(body);
        if (!parsed.success) {
            const coded = parsed.error.issues.find((i) => /^(parts_|image_or_images$)/.test(i.message));
            if (coded) {
                await this.refundScanCharge(req);
                throw new common_1.BadRequestException(coded.message);
            }
            throw new common_1.BadRequestException(parsed.error.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`));
        }
        const { imageBase64, images, userPrompt, mimeType, communityBaseline } = parsed.data;
        const scanOptions = { communityBaseline: communityBaseline === true };
        if (images) {
            const aiModel = await this.userAiModel(req.user.id);
            try {
                await this.subscriptionsService.trackAiUsage(req.user.id, 'ocr', 2.0 * (images.length - 1) * (0, model_resolver_1.getAiCostMultiplier)(aiModel), req.accountId);
            }
            catch (err) {
                if (err instanceof common_1.ForbiddenException)
                    await this.refundScanCharge(req, aiModel);
                throw err;
            }
            return this.ocrService.parseReceiptParts(images.map((p) => ({ imageBase64: p.imageBase64, mimeType: p.mimeType ?? 'image/jpeg' })), req.user.id, req.accountId, userPrompt, scanOptions);
        }
        if (!imageBase64)
            throw new common_1.BadRequestException('image_or_images');
        if (mimeType === 'application/pdf') {
            return this.ocrService.parseReceiptPdf(imageBase64, req.user.id, req.accountId, userPrompt, scanOptions);
        }
        return this.ocrService.parseReceipt(imageBase64, req.user.id, req.accountId, userPrompt, undefined, scanOptions);
    }
    async scanPriceTag(req, body) {
        const { imageBase64, mimeType } = sanitize_1.ScanPriceTagRequestSchema.parse(body);
        return this.priceTagService.scan(imageBase64, req.accountId, mimeType);
    }
    async extractText(req, body) {
        return { text: await this.ocrService.extractTextFromImage(body.imageBase64, req.user.id) };
    }
    async categorizeUncategorized(req) {
        return this.categorizeSuggestionsService.suggest(req.accountId);
    }
    async categorizeUncategorizedIncome(req) {
        return this.categorizeIncomeSuggestionsService.suggest(req.accountId);
    }
    async suggestCategory(req, description) {
        const historySuggestion = await this.categorizationService.suggestFromHistory(req.accountId, description);
        if (historySuggestion) {
            return {
                categoryId: historySuggestion.categoryId,
                categoryName: historySuggestion.categoryName,
                confidence: historySuggestion.confidence,
                source: 'history',
            };
        }
        const aiResult = await this.categorizationService.categorize(description, req.user.id, req.accountId);
        return {
            categoryId: aiResult.categoryId,
            categoryName: aiResult.categoryName,
            confidence: aiResult.confidence,
            source: 'ai',
        };
    }
    async suggestTags(req, description, merchant) {
        return this.tagSuggestionService.suggestTags(req.accountId, description, merchant, req.user.id);
    }
    async suggestProject(req, body) {
        return this.projectSuggestionService.suggestProject(req.accountId, body, req.user.id);
    }
    async createGoal(req, body) {
        return this.goalPlannerService.createGoal(req.accountId, req.user.id, body);
    }
    async listGoals(req) {
        return this.goalPlannerService.listGoals(req.accountId);
    }
    async getGoal(req, id) {
        return this.goalPlannerService.getGoal(req.accountId, id);
    }
    async getGoalProgress(req, id) {
        return this.goalPlannerService.getProgress(req.accountId, id);
    }
    async updateGoal(req, id, body) {
        return this.goalPlannerService.updateGoal(req.accountId, id, body, { userId: req.user.id });
    }
    async deleteGoal(req, id) {
        return this.goalPlannerService.deleteGoal(req.accountId, id);
    }
    async getGoalContributions(req, id) {
        return this.goalPlannerService.getContributions(req.accountId, id);
    }
    async regenerateGoalPlan(req, id) {
        return this.goalPlannerService.generatePlan(req.accountId, id, req.user.id);
    }
};
exports.AiController = AiController;
__decorate([
    (0, common_1.Get)('geocode/search'),
    __param(0, (0, common_1.Query)('q')),
    __param(1, (0, common_1.Query)('lat')),
    __param(2, (0, common_1.Query)('lng')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String]),
    __metadata("design:returntype", Promise)
], AiController.prototype, "geocodeSearch", null);
__decorate([
    (0, common_1.Post)('transcribe'),
    (0, common_1.UseGuards)(ai_usage_guard_1.AiUsageGuard),
    (0, track_ai_usage_decorator_1.TrackAiUsage)('voice', 1.0),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AiController.prototype, "transcribe", null);
__decorate([
    (0, common_1.Post)('parse-expense'),
    (0, common_1.UseGuards)(ai_usage_guard_1.AiUsageGuard),
    (0, track_ai_usage_decorator_1.TrackAiUsage)('parse', 1.0),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], AiController.prototype, "parseExpense", null);
__decorate([
    (0, common_1.Post)('parse-income'),
    (0, common_1.UseGuards)(ai_usage_guard_1.AiUsageGuard),
    (0, track_ai_usage_decorator_1.TrackAiUsage)('parse', 1.0),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], AiController.prototype, "parseIncome", null);
__decorate([
    (0, common_1.Post)('categorize'),
    (0, common_1.UseGuards)(ai_usage_guard_1.AiUsageGuard),
    (0, track_ai_usage_decorator_1.TrackAiUsage)('categorization', 0.5),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], AiController.prototype, "categorize", null);
__decorate([
    (0, common_1.Post)('chat'),
    (0, common_1.UseGuards)(ai_usage_guard_1.AiUsageGuard),
    (0, track_ai_usage_decorator_1.TrackAiUsage)('chat', 1.0),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], AiController.prototype, "chat", null);
__decorate([
    (0, common_1.Post)('chat/confirm'),
    (0, common_1.UseGuards)(account_role_guard_1.AccountRoleGuard, ai_usage_guard_1.AiUsageGuard),
    (0, account_role_guard_1.RequireRole)('editor'),
    (0, track_ai_usage_decorator_1.TrackAiUsage)('chat', 0.5),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], AiController.prototype, "confirmAction", null);
__decorate([
    (0, common_1.Post)('chat/reject'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], AiController.prototype, "rejectAction", null);
__decorate([
    (0, common_1.Get)('chat/conversations'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AiController.prototype, "getConversations", null);
__decorate([
    (0, common_1.Get)('chat/conversations/:id/messages'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], AiController.prototype, "getConversationMessages", null);
__decorate([
    (0, common_1.Get)('chat/conversations/:id/poll'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Query)('since')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", Promise)
], AiController.prototype, "pollConversation", null);
__decorate([
    (0, common_1.Patch)('chat/conversations/:id/shared'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", Promise)
], AiController.prototype, "setConversationShared", null);
__decorate([
    (0, common_1.Patch)('chat/conversations/:id/title'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.UpdateConversationTitleDto]),
    __metadata("design:returntype", Promise)
], AiController.prototype, "renameConversation", null);
__decorate([
    (0, common_1.Delete)('chat/conversations/:id'),
    (0, common_1.HttpCode)(common_1.HttpStatus.NO_CONTENT),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], AiController.prototype, "deleteConversation", null);
__decorate([
    (0, common_1.Put)('chat/conversations/:id/pin'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", Promise)
], AiController.prototype, "setConversationPinned", null);
__decorate([
    (0, common_1.Get)('receipt-duplicate'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('fingerprint')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], AiController.prototype, "findReceiptDuplicate", null);
__decorate([
    (0, common_1.Post)('scan-receipt'),
    (0, common_1.UseGuards)(ai_usage_guard_1.AiUsageGuard),
    (0, track_ai_usage_decorator_1.TrackAiUsage)('ocr', 2.0),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], AiController.prototype, "scanReceipt", null);
__decorate([
    (0, common_1.Post)('scan-price-tag'),
    (0, common_1.UseGuards)(ai_usage_guard_1.AiUsageGuard),
    (0, track_ai_usage_decorator_1.TrackAiUsage)('ocr', 1.0),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], AiController.prototype, "scanPriceTag", null);
__decorate([
    (0, common_1.Post)('extract-text'),
    (0, common_1.UseGuards)(ai_usage_guard_1.AiUsageGuard),
    (0, track_ai_usage_decorator_1.TrackAiUsage)('ocr', 2.0),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], AiController.prototype, "extractText", null);
__decorate([
    (0, common_1.Post)('categorize-uncategorized'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AiController.prototype, "categorizeUncategorized", null);
__decorate([
    (0, common_1.Post)('categorize-uncategorized-income'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AiController.prototype, "categorizeUncategorizedIncome", null);
__decorate([
    (0, common_1.Get)('suggest-category'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('description')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], AiController.prototype, "suggestCategory", null);
__decorate([
    (0, common_1.Get)('suggest-tags'),
    (0, common_1.UseGuards)(ai_usage_guard_1.AiUsageGuard),
    (0, track_ai_usage_decorator_1.TrackAiUsage)('tag_suggestion', 0.5),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('description')),
    __param(2, (0, common_1.Query)('merchant')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", Promise)
], AiController.prototype, "suggestTags", null);
__decorate([
    (0, common_1.Post)('suggest-project'),
    (0, common_1.UseGuards)(ai_usage_guard_1.AiUsageGuard),
    (0, track_ai_usage_decorator_1.TrackAiUsage)('project_suggestion', 0.5),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], AiController.prototype, "suggestProject", null);
__decorate([
    (0, common_1.Post)('goals'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard(), ai_usage_guard_1.AiUsageGuard),
    (0, track_ai_usage_decorator_1.TrackAiUsage)('goal_plan', 2.0),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], AiController.prototype, "createGoal", null);
__decorate([
    (0, common_1.Get)('goals'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AiController.prototype, "listGoals", null);
__decorate([
    (0, common_1.Get)('goals/:id'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], AiController.prototype, "getGoal", null);
__decorate([
    (0, common_1.Get)('goals/:id/progress'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], AiController.prototype, "getGoalProgress", null);
__decorate([
    (0, common_1.Patch)('goals/:id'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", Promise)
], AiController.prototype, "updateGoal", null);
__decorate([
    (0, common_1.Delete)('goals/:id'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], AiController.prototype, "deleteGoal", null);
__decorate([
    (0, common_1.Get)('goals/:id/contributions'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], AiController.prototype, "getGoalContributions", null);
__decorate([
    (0, common_1.Post)('goals/:id/regenerate-plan'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard(), ai_usage_guard_1.AiUsageGuard),
    (0, track_ai_usage_decorator_1.TrackAiUsage)('goal_plan', 2.0),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], AiController.prototype, "regenerateGoalPlan", null);
exports.AiController = AiController = __decorate([
    (0, common_1.Controller)('ai'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, account_context_middleware_1.AccountContextGuard),
    __metadata("design:paramtypes", [whisper_service_1.WhisperService,
        chat_service_1.ChatService,
        categorization_service_1.CategorizationService,
        ocr_service_1.OcrService,
        tag_suggestion_service_1.TagSuggestionService,
        project_suggestion_service_1.ProjectSuggestionService,
        goal_planner_service_1.GoalPlannerService,
        geocoding_service_1.GeocodingService,
        categorize_suggestions_service_1.CategorizeSuggestionsService,
        categorize_income_suggestions_service_1.CategorizeIncomeSuggestionsService,
        receipt_duplicate_service_1.ReceiptDuplicateService,
        price_tag_service_1.PriceTagService,
        usage_tracking_service_1.UsageTrackingService,
        prisma_service_1.PrismaService])
], AiController);
//# sourceMappingURL=ai.controller.js.map