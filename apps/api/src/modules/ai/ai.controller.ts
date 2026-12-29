import {
  Controller,
  Get,
  Post,
  Patch,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccountContextGuard } from '../../common/middleware/account-context.middleware';
import { AccountRoleGuard, RequireRole, ViewerBlockGuard } from '../accounts/guards/account-role.guard';
import { AiUsageGuard } from '../subscriptions/guards/ai-usage.guard';
import { TrackAiUsage } from '../subscriptions/decorators/track-ai-usage.decorator';
import { AuthenticatedRequest } from '../../common/types';
import { WhisperService } from './services/whisper.service';
import { ChatPinnedQuestionsService } from './services/chat-pinned-questions.service';
import { ChatFeedbackService } from './services/chat-feedback.service';
import { ChatService } from './services/chat.service';
import { CategorizationService } from './services/categorization.service';
import { OcrService } from './services/ocr.service';
import { ReceiptDuplicateService } from '../expenses/receipt-duplicate.service';
import type { ReceiptDuplicateCheckResponse } from '@budget/shared-types';
import { TagSuggestionService } from './services/tag-suggestion.service';
import { ProjectSuggestionService } from './services/project-suggestion.service';
import { GoalPlannerService } from './services/goal-planner.service';
import { GeocodingService } from './services/geocoding.service';
import { CategorizeSuggestionsService } from './services/categorize-suggestions.service';
import { CategorizeIncomeSuggestionsService } from './services/categorize-income-suggestions.service';
import { isPdfPasswordError } from '../../common/pdf/pdf-password';
import { ScanPriceTagRequestSchema, ScanReceiptRequestSchema } from './utils/sanitize';
import { PriceTagService } from './services/price-tag.service';
import { UsageTrackingService } from '../subscriptions/usage-tracking.service';
import { PrismaService } from '../../database/prisma.service';
import { getAiCostMultiplier } from './services/model-resolver';
import {
  AI_DESCRIPTION_MAX_CHARS,
  UpdateConversationTitleDto,
  PinChatQuestionDto,
  ChatFeedbackDto,
  TranscribeDto,
  ParseTextDto,
  CategorizeDto,
  ChatMessageDto,
  ConfirmChatActionDto,
  RejectChatActionDto,
  SetConversationSharedDto,
  SetConversationPinnedDto,
  ExtractTextDto,
  SuggestProjectDto,
  CreateGoalDto,
  UpdateGoalDto,
} from './dto';

@Controller('ai')
@UseGuards(JwtAuthGuard, AccountContextGuard)
export class AiController {
  constructor(
    private readonly whisperService: WhisperService,
    private readonly chatService: ChatService,
    private readonly categorizationService: CategorizationService,
    private readonly ocrService: OcrService,
    private readonly tagSuggestionService: TagSuggestionService,
    private readonly projectSuggestionService: ProjectSuggestionService,
    private readonly goalPlannerService: GoalPlannerService,
    private readonly geocodingService: GeocodingService,
    private readonly categorizeSuggestionsService: CategorizeSuggestionsService,
    private readonly categorizeIncomeSuggestionsService: CategorizeIncomeSuggestionsService,
    private readonly receiptDuplicates: ReceiptDuplicateService,
    private readonly priceTagService: PriceTagService,
    private readonly subscriptionsService: UsageTrackingService,
    private readonly prisma: PrismaService,
    private readonly pinnedQuestions: ChatPinnedQuestionsService,
    private readonly chatFeedback: ChatFeedbackService,
  ) {}

  // Forward-geocode a typed query into up to 5 candidate places for the expense
  // location-picker search box. Free (not an OpenAI call), so no AiUsageGuard.
  @Get('geocode/search')
  async geocodeSearch(
    @Query('q') q?: string,
    @Query('lat') lat?: string,
    @Query('lng') lng?: string,
  ) {
    // Optional origin biases results toward (and sorts by proximity to) the user.
    const latN = lat !== undefined ? parseFloat(lat) : NaN;
    const lngN = lng !== undefined ? parseFloat(lng) : NaN;
    const origin =
      Number.isFinite(latN) && Number.isFinite(lngN) ? { lat: latN, lng: lngN } : undefined;
    const results = await this.geocodingService.search(typeof q === 'string' ? q : '', origin);
    return { results };
  }

  @Post('transcribe')
  @UseGuards(AiUsageGuard)
  @TrackAiUsage('voice', 1.0)
  async transcribe(
    @Body() body: TranscribeDto,
  ) {
    const buffer = Buffer.from(body.audio, 'base64');
    return this.whisperService.transcribe(buffer, body.language);
  }

  @Post('parse-expense')
  @UseGuards(AiUsageGuard)
  @TrackAiUsage('parse', 1.0)
  async parseExpense(
    @Req() req: AuthenticatedRequest,
    @Body() body: ParseTextDto,
  ) {
    return this.categorizationService.parseExpenseFromText(body.text, req.user.id, req.accountId);
  }

  @Post('parse-income')
  @UseGuards(AiUsageGuard)
  @TrackAiUsage('parse', 1.0)
  async parseIncome(
    @Req() req: AuthenticatedRequest,
    @Body() body: ParseTextDto,
  ) {
    return this.categorizationService.parseIncomeFromText(body.text, req.user.id, req.accountId);
  }

  @Post('categorize')
  @UseGuards(AiUsageGuard)
  @TrackAiUsage('categorization', 0.5)
  async categorize(
    @Req() req: AuthenticatedRequest,
    @Body() body: CategorizeDto,
  ) {
    return this.categorizationService.categorize(body.description, req.user.id, req.accountId);
  }

  @Post('chat')
  @UseGuards(AiUsageGuard)
  @TrackAiUsage('chat', 1.0)
  async chat(
    @Req() req: AuthenticatedRequest,
    @Body() body: ChatMessageDto,
  ) {
    return this.chatService.chat(
      req.user.id,
      body.message,
      body.conversationId,
      req.accountId,
      undefined,
      req.accountRole,
      (req.user as { name?: string }).name ?? null,
      body.mentions,
      body.isShared,
    );
  }

  @Post('chat/confirm')
  @UseGuards(AccountRoleGuard, AiUsageGuard)
  @RequireRole('editor')
  @TrackAiUsage('chat', 0.5)
  async confirmAction(
    @Req() req: AuthenticatedRequest,
    @Body() body: ConfirmChatActionDto,
  ) {
    const overrides = { skipIndexes: body.skipIndexes, amountOverrides: body.amountOverrides };
    return this.chatService.confirmAction(req.user.id, body.conversationId, body.actionId, req.accountId, overrides);
  }

  @Post('chat/reject')
  async rejectAction(
    @Req() req: AuthenticatedRequest,
    @Body() body: RejectChatActionDto,
  ) {
    return this.chatService.rejectAction(req.user.id, body.conversationId, body.actionId, body.reason, req.accountId);
  }

  @Get('chat/conversations')
  async getConversations(@Req() req: AuthenticatedRequest) {
    return this.chatService.getConversations(req.user.id, req.accountId);
  }

  @Get('chat/conversations/search')
  async searchConversations(@Req() req: AuthenticatedRequest, @Query('q') q?: string) {
    return this.chatService.searchConversations(req.user.id, req.accountId, q);
  }

  @Get('chat/conversations/:id/messages')
  async getConversationMessages(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.chatService.getConversationMessages(req.user.id, id, req.accountId);
  }

  @Get('chat/conversations/:id/poll')
  async pollConversation(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Query('since') since?: string,
  ) {
    return this.chatService.pollMessages(req.user.id, id, req.accountId, since);
  }

  @Patch('chat/conversations/:id/shared')
  async setConversationShared(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: SetConversationSharedDto,
  ) {
    return this.chatService.setConversationShared(req.user.id, id, req.accountId, req.accountRole, body.isShared);
  }

  // No ViewerBlockGuard here, matching /shared above: renaming/deleting one's
  // own conversation and pinning a visible one are not account-mutating
  // writes in the sense that guard exists for.
  @Patch('chat/conversations/:id/title')
  async renameConversation(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateConversationTitleDto,
  ) {
    return this.chatService.renameConversation(req.user.id, id, req.accountId, dto.title);
  }

  @Delete('chat/conversations/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteConversation(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    await this.chatService.deleteConversation(req.user.id, id, req.accountId);
  }

  // Per-USER pinned questions (not account-scoped). See docs/contracts/chat-pinned-questions.md
  @Get('chat/pinned-questions')
  async listPinnedQuestions(@Req() req: AuthenticatedRequest) {
    return this.pinnedQuestions.list(req.user.id);
  }

  @Post('chat/pinned-questions')
  async pinQuestion(@Req() req: AuthenticatedRequest, @Body() dto: PinChatQuestionDto) {
    return this.pinnedQuestions.pin(req.user.id, dto.text);
  }

  @Delete('chat/pinned-questions/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async unpinQuestion(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    await this.pinnedQuestions.unpin(req.user.id, id);
  }

  // Thumbs on an assistant answer. No AiUsageGuard: a vote is not an AI call. See docs/contracts/chat-answer-feedback.md
  @Put('chat/messages/:messageId/feedback')
  async submitChatFeedback(
    @Req() req: AuthenticatedRequest,
    @Param('messageId') messageId: string,
    @Body() dto: ChatFeedbackDto,
  ) {
    return this.chatFeedback.submit(req.accountId, req.user.id, messageId, dto);
  }

  @Delete('chat/messages/:messageId/feedback')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeChatFeedback(@Req() req: AuthenticatedRequest, @Param('messageId') messageId: string) {
    await this.chatFeedback.remove(req.accountId, req.user.id, messageId);
  }

  @Put('chat/conversations/:id/pin')
  async setConversationPinned(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: SetConversationPinnedDto,
  ) {
    return this.chatService.setConversationPinned(req.user.id, id, req.accountId, body.pinned);
  }

  /**
   * Stage 1 of the duplicate warning (ABA-603): has this exact file been scanned
   * and saved before? The client sends only the fingerprint it computed on the
   * device, so the file is not uploaded twice, and there is deliberately no
   * AiUsageGuard — asking must never cost the AI request it exists to save.
   */
  @Get('receipt-duplicate')
  async findReceiptDuplicate(
    @Req() req: AuthenticatedRequest,
    @Query('fingerprint') fingerprint?: string,
  ): Promise<ReceiptDuplicateCheckResponse> {
    return { duplicate: await this.receiptDuplicates.findByFingerprint(req.accountId, fingerprint ?? '') };
  }

  private async userAiModel(userId: string): Promise<string | undefined> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { aiModel: true } });
    return user?.aiModel ?? undefined;
  }

  /** Gives back the 2.0 x multiplier AiUsageGuard charged for a scan that did not run. */
  private async refundScanCharge(req: AuthenticatedRequest, knownModel?: string): Promise<void> {
    const aiModel = knownModel ?? (await this.userAiModel(req.user.id));
    await this.subscriptionsService.refundAiUsage(req.user.id, 'ocr', 2.0 * getAiCostMultiplier(aiModel), req.accountId);
  }

  @Post('scan-receipt')
  @UseGuards(AiUsageGuard)
  @TrackAiUsage('ocr', 2.0)
  async scanReceipt(
    @Req() req: AuthenticatedRequest,
    @Body() body: unknown,
  ) {
    const parsed = ScanReceiptRequestSchema.safeParse(body);
    if (!parsed.success) {
      // Part / exclusivity errors carry a stable code the clients can map. A client mistake must not
      // cost a scan: AiUsageGuard already charged part 1, so give it back. Every other Zod failure is a 400 too.
      const coded = parsed.error.issues.find((i) => /^(parts_|image_or_images$)/.test(i.message));
      if (coded) {
        await this.refundScanCharge(req);
        throw new BadRequestException(coded.message);
      }
      throw new BadRequestException(parsed.error.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`));
    }
    const { imageBase64, images, userPrompt, mimeType, password, communityBaseline } = parsed.data;
    // ABA-642: only new app builds send `communityBaseline`; bots and old builds never do.
    const scanOptions = { communityBaseline: communityBaseline === true };
    if (images) {
      // AiUsageGuard already charged part 1 (2.0 x multiplier) from the static decorator, before the
      // body was readable. Parts 2..n are charged here, BEFORE the model call; trackAiUsage enforces the
      // tier limit against used + extra, so a user without room for every part is refused with OCR untouched.
      const aiModel = await this.userAiModel(req.user.id);
      try {
        await this.subscriptionsService.trackAiUsage(
          req.user.id,
          'ocr',
          2.0 * (images.length - 1) * getAiCostMultiplier(aiModel),
          req.accountId,
        );
      } catch (err) {
        // Tier limit hit: the scan never runs, so part 1's guard charge goes back.
        if (err instanceof ForbiddenException) await this.refundScanCharge(req, aiModel);
        throw err;
      }
      return this.ocrService.parseReceiptParts(images.map((p) => ({ imageBase64: p.imageBase64, mimeType: p.mimeType ?? 'image/jpeg' })), req.user.id, req.accountId, userPrompt, scanOptions);
    }
    if (!imageBase64) throw new BadRequestException('image_or_images');
    if (mimeType === 'application/pdf') {
      // Read before the scan: a refund must match what the guard charged, not a model
      // switched while the request was running.
      const aiModel = await this.userAiModel(req.user.id);
      try {
        return await this.ocrService.parseReceiptPdf(
          imageBase64,
          req.user.id,
          req.accountId,
          userPrompt,
          scanOptions,
          password || undefined,
        );
      } catch (err) {
        // A locked file was never read, so it costs nothing.
        if (isPdfPasswordError(err)) await this.refundScanCharge(req, aiModel);
        throw err;
      }
    }

    return this.ocrService.parseReceipt(imageBase64, req.user.id, req.accountId, userPrompt, undefined, scanOptions);
  }

  /**
   * Reads a shelf price tag for the shopping list (product, price, pack size,
   * promo). Read-only — the client shows the result for the user to confirm.
   * Weighted 1.0, half a receipt: one small image and a short JSON answer.
   */
  @Post('scan-price-tag')
  @UseGuards(AiUsageGuard)
  @TrackAiUsage('ocr', 1.0)
  async scanPriceTag(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const parsed = ScanPriceTagRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`));
    }
    const { imageBase64, mimeType } = parsed.data;
    return this.priceTagService.scan(imageBase64, req.accountId, mimeType);
  }

  @Post('extract-text')
  @UseGuards(AiUsageGuard)
  @TrackAiUsage('ocr', 2.0)
  async extractText(@Req() req: AuthenticatedRequest, @Body() body: ExtractTextDto) {
    return { text: await this.ocrService.extractTextFromImage(body.imageBase64, req.user.id) };
  }

  /**
   * Suggests categories for this account's uncategorized expenses. Read-only —
   * the client applies the reviewed result through the ordinary category and
   * bulk-update endpoints. Outside the monthly AI quota; its own daily ceiling
   * (AI_CATEGORIZE_MAX_PER_DAY) lives in the service.
   */
  @Post('categorize-uncategorized')
  @UseGuards(new ViewerBlockGuard())
  async categorizeUncategorized(@Req() req: AuthenticatedRequest) {
    return this.categorizeSuggestionsService.suggest(req.accountId);
  }

  /**
   * Income counterpart of categorize-uncategorized. Read-only, same posture —
   * the client applies the reviewed result via PATCH /incomes/bulk. Shares
   * the expense pass's daily ceiling (AI_CATEGORIZE_MAX_PER_DAY).
   */
  @Post('categorize-uncategorized-income')
  @UseGuards(new ViewerBlockGuard())
  async categorizeUncategorizedIncome(@Req() req: AuthenticatedRequest) {
    return this.categorizeIncomeSuggestionsService.suggest(req.accountId);
  }

  @Get('suggest-category')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  async suggestCategory(
    @Req() req: AuthenticatedRequest,
    @Query('description') description: string,
  ) {
    // A repeated query key arrives as an array, so the declared type is not enough.
    if (typeof description !== 'string' || !description.trim() || description.length > AI_DESCRIPTION_MAX_CHARS) {
      throw new BadRequestException('description must be a non-empty string');
    }
    const historySuggestion = await this.categorizationService.suggestFromHistory(
      req.accountId,
      description,
    );

    if (historySuggestion) {
      return {
        categoryId: historySuggestion.categoryId,
        categoryName: historySuggestion.categoryName,
        confidence: historySuggestion.confidence,
        source: 'history' as const,
      };
    }

    // Fallback to AI. Charged here, not by AiUsageGuard: an answer from history is free.
    const aiModel = await this.userAiModel(req.user.id);
    await this.subscriptionsService.trackAiUsage(
      req.user.id,
      'categorization',
      0.5 * getAiCostMultiplier(aiModel),
      req.accountId,
    );
    const aiResult = await this.categorizationService.categorize(
      description,
      req.user.id,
      req.accountId,
    );

    return {
      categoryId: aiResult.categoryId,
      categoryName: aiResult.categoryName,
      confidence: aiResult.confidence,
      source: 'ai' as const,
    };
  }

  @Get('suggest-tags')
  @UseGuards(AiUsageGuard)
  @TrackAiUsage('tag_suggestion', 0.5)
  async suggestTags(
    @Req() req: AuthenticatedRequest,
    @Query('description') description: string,
    @Query('merchant') merchant?: string,
  ) {
    return this.tagSuggestionService.suggestTags(
      req.accountId,
      description,
      merchant,
      req.user.id,
    );
  }

  @Post('suggest-project')
  @UseGuards(AiUsageGuard)
  @TrackAiUsage('project_suggestion', 0.5)
  async suggestProject(
    @Req() req: AuthenticatedRequest,
    @Body() body: SuggestProjectDto,
  ) {
    return this.projectSuggestionService.suggestProject(req.accountId, body, req.user.id);
  }

  // ── Savings Goals ──

  @Post('goals')
  @UseGuards(new ViewerBlockGuard(), AiUsageGuard)
  @TrackAiUsage('goal_plan', 2.0)
  async createGoal(
    @Req() req: AuthenticatedRequest,
    @Body() body: CreateGoalDto,
  ) {
    return this.goalPlannerService.createGoal(req.accountId, req.user.id, body);
  }

  @Get('goals')
  async listGoals(@Req() req: AuthenticatedRequest) {
    return this.goalPlannerService.listGoals(req.accountId);
  }

  @Get('goals/:id')
  async getGoal(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.goalPlannerService.getGoal(req.accountId, id);
  }

  @Get('goals/:id/progress')
  async getGoalProgress(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.goalPlannerService.getProgress(req.accountId, id);
  }

  @Patch('goals/:id')
  @UseGuards(new ViewerBlockGuard())
  async updateGoal(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: UpdateGoalDto,
  ) {
    return this.goalPlannerService.updateGoal(req.accountId, id, body, { userId: req.user.id });
  }

  @Delete('goals/:id')
  @UseGuards(new ViewerBlockGuard())
  async deleteGoal(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.goalPlannerService.deleteGoal(req.accountId, id);
  }

  @Get('goals/:id/contributions')
  async getGoalContributions(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.goalPlannerService.getContributions(req.accountId, id);
  }

  @Post('goals/:id/regenerate-plan')
  @UseGuards(new ViewerBlockGuard(), AiUsageGuard)
  @TrackAiUsage('goal_plan', 2.0)
  async regenerateGoalPlan(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.goalPlannerService.generatePlan(req.accountId, id, req.user.id);
  }
}
