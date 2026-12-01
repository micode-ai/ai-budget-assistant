import { AuthenticatedRequest } from '../../common/types';
import { WhisperService } from './services/whisper.service';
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
import { PriceTagService } from './services/price-tag.service';
import { UsageTrackingService } from '../subscriptions/usage-tracking.service';
import { PrismaService } from '../../database/prisma.service';
import { UpdateConversationTitleDto } from './dto';
export declare class AiController {
    private readonly whisperService;
    private readonly chatService;
    private readonly categorizationService;
    private readonly ocrService;
    private readonly tagSuggestionService;
    private readonly projectSuggestionService;
    private readonly goalPlannerService;
    private readonly geocodingService;
    private readonly categorizeSuggestionsService;
    private readonly categorizeIncomeSuggestionsService;
    private readonly receiptDuplicates;
    private readonly priceTagService;
    private readonly subscriptionsService;
    private readonly prisma;
    constructor(whisperService: WhisperService, chatService: ChatService, categorizationService: CategorizationService, ocrService: OcrService, tagSuggestionService: TagSuggestionService, projectSuggestionService: ProjectSuggestionService, goalPlannerService: GoalPlannerService, geocodingService: GeocodingService, categorizeSuggestionsService: CategorizeSuggestionsService, categorizeIncomeSuggestionsService: CategorizeIncomeSuggestionsService, receiptDuplicates: ReceiptDuplicateService, priceTagService: PriceTagService, subscriptionsService: UsageTrackingService, prisma: PrismaService);
    geocodeSearch(q?: string, lat?: string, lng?: string): Promise<{
        results: import("./services/geocoding.service").GeocodeSearchResult[];
    }>;
    transcribe(body: {
        audio: string;
        language?: string;
    }): Promise<{
        text: string;
        language: string;
        duration: number;
    }>;
    parseExpense(req: AuthenticatedRequest, body: {
        text: string;
    }): Promise<{
        amount: any;
        currencyCode: any;
        description: any;
        categoryId: string | undefined;
        categorySuggestion: any;
        confidence: any;
        merchant: any;
    }>;
    parseIncome(req: AuthenticatedRequest, body: {
        text: string;
    }): Promise<{
        amount: any;
        currencyCode: any;
        description: any;
        categoryId: string | undefined;
        categorySuggestion: any;
        confidence: any;
    }>;
    categorize(req: AuthenticatedRequest, body: {
        description: string;
    }): Promise<{
        categoryId: string | undefined;
        categoryName: any;
        confidence: any;
    }>;
    chat(req: AuthenticatedRequest, body: {
        message: string;
        conversationId?: string;
        mentions?: {
            userId: string;
        }[];
        isShared?: boolean;
    }): Promise<{
        message: string;
        conversationId: string | null;
        aiResponded: boolean;
        encryptionRestricted: boolean;
        userMessageId?: undefined;
        userMessageCreatedAt?: undefined;
        assistantMessageId?: undefined;
        assistantCreatedAt?: undefined;
    } | {
        message: string;
        conversationId: any;
        aiResponded: boolean;
        userMessageId: string;
        userMessageCreatedAt: string;
        encryptionRestricted?: undefined;
        assistantMessageId?: undefined;
        assistantCreatedAt?: undefined;
    } | {
        message: string;
        conversationId: any;
        aiResponded: boolean;
        userMessageId: string;
        userMessageCreatedAt: string;
        assistantMessageId: string;
        assistantCreatedAt: string;
        encryptionRestricted?: undefined;
    } | {
        aiResponded: boolean;
        userMessageId: string;
        userMessageCreatedAt: string;
        message: string;
        conversationId: string;
        pendingAction: import("@budget/shared-types").ChatPendingAction;
        assistantMessageId: string;
        assistantCreatedAt: string;
        encryptionRestricted?: undefined;
    } | {
        aiResponded: boolean;
        userMessageId: string;
        userMessageCreatedAt: string;
        assistantMessageId: string;
        assistantCreatedAt: string;
        attachment?: import("@budget/shared-types").ChatChartAttachment | undefined;
        message: string;
        conversationId: string;
        actionResult: import("@budget/shared-types").ChatActionResult;
        encryptionRestricted?: undefined;
    }>;
    confirmAction(req: AuthenticatedRequest, body: {
        conversationId: string;
        actionId: string;
    }): Promise<{
        message: string;
        conversationId: string;
        actionResult: import("@budget/shared-types").ChatActionResult;
        assistantMessageId: string;
        assistantCreatedAt: string;
    }>;
    rejectAction(req: AuthenticatedRequest, body: {
        conversationId: string;
        actionId: string;
        reason?: string;
    }): Promise<{
        message: string;
        conversationId: string;
        assistantMessageId: string;
        assistantCreatedAt: string;
    }>;
    getConversations(req: AuthenticatedRequest): Promise<{
        id: any;
        title: any;
        isShared: any;
        isOwner: boolean;
        isPinned: boolean;
        createdAt: any;
        updatedAt: any;
    }[]>;
    getConversationMessages(req: AuthenticatedRequest, id: string): Promise<any[]>;
    pollConversation(req: AuthenticatedRequest, id: string, since?: string): Promise<any[]>;
    setConversationShared(req: AuthenticatedRequest, id: string, body: {
        isShared: boolean;
    }): Promise<{
        id: string;
        isShared: boolean;
    }>;
    renameConversation(req: AuthenticatedRequest, id: string, dto: UpdateConversationTitleDto): Promise<{
        id: string;
        title: string | null;
    }>;
    deleteConversation(req: AuthenticatedRequest, id: string): Promise<void>;
    setConversationPinned(req: AuthenticatedRequest, id: string, body: {
        pinned: boolean;
    }): Promise<{
        id: string;
        isPinned: boolean;
    }>;
    findReceiptDuplicate(req: AuthenticatedRequest, fingerprint?: string): Promise<ReceiptDuplicateCheckResponse>;
    private userAiModel;
    private refundScanCharge;
    scanReceipt(req: AuthenticatedRequest, body: unknown): Promise<import("./services/ocr.service").ReceiptExpense>;
    scanPriceTag(req: AuthenticatedRequest, body: unknown): Promise<import("@budget/shared-types").ScanPriceTagResponse>;
    extractText(req: AuthenticatedRequest, body: {
        imageBase64: string;
    }): Promise<{
        text: string;
    }>;
    categorizeUncategorized(req: AuthenticatedRequest): Promise<import("@budget/shared-types").CategorizeSuggestionsResponse>;
    categorizeUncategorizedIncome(req: AuthenticatedRequest): Promise<import("@budget/shared-types").CategorizeIncomeSuggestionsResponse>;
    suggestCategory(req: AuthenticatedRequest, description: string): Promise<{
        categoryId: string;
        categoryName: string;
        confidence: number;
        source: "history";
    } | {
        categoryId: string | undefined;
        categoryName: any;
        confidence: any;
        source: "ai";
    }>;
    suggestTags(req: AuthenticatedRequest, description: string, merchant?: string): Promise<{
        tags: Array<{
            name: string;
            confidence: number;
            source: "history" | "embedding" | "ai";
            existingTagId?: string;
        }>;
    }>;
    suggestProject(req: AuthenticatedRequest, body: {
        description: string;
        date: string;
        locationName?: string;
    }): Promise<{
        projectId?: string;
        projectName?: string;
        confidence: number;
    } | null>;
    createGoal(req: AuthenticatedRequest, body: {
        name: string;
        targetAmount: number;
        currencyCode: string;
        deadline: string;
    }): Promise<{
        goal: {
            id: any;
            accountId: any;
            userId: any;
            name: any;
            targetAmount: number;
            currentAmount: number;
            currencyCode: any;
            deadline: any;
            status: any;
            aiPlan: any;
            createdAt: any;
            updatedAt: any;
        };
        plan: {
            checkpoints: import("./services/goal-plan.util").GoalCheckpoint[];
            categoryLimits: import("./services/goal-plan.util").GoalCategoryLimit[];
            summary: string;
            monthlyContribution: number;
            weeklyContribution: number;
            estimatedCompletionDate: string;
            feasibility: import("./services/goal-plan.util").GoalFeasibility;
        };
    }>;
    listGoals(req: AuthenticatedRequest): Promise<{
        id: any;
        accountId: any;
        userId: any;
        name: any;
        targetAmount: number;
        currentAmount: number;
        currencyCode: any;
        deadline: any;
        status: any;
        aiPlan: any;
        createdAt: any;
        updatedAt: any;
    }[]>;
    getGoal(req: AuthenticatedRequest, id: string): Promise<{
        id: any;
        accountId: any;
        userId: any;
        name: any;
        targetAmount: number;
        currentAmount: number;
        currencyCode: any;
        deadline: any;
        status: any;
        aiPlan: any;
        createdAt: any;
        updatedAt: any;
    }>;
    getGoalProgress(req: AuthenticatedRequest, id: string): Promise<{
        goal: {
            id: any;
            accountId: any;
            userId: any;
            name: any;
            targetAmount: number;
            currentAmount: number;
            currencyCode: any;
            deadline: any;
            status: any;
            aiPlan: any;
            createdAt: any;
            updatedAt: any;
        };
        percentComplete: number;
        onTrack: boolean;
        projectedCompletionDate: string;
        monthlyNeeded: number;
        behindByAmount: number;
    }>;
    updateGoal(req: AuthenticatedRequest, id: string, body: {
        name?: string;
        targetAmount?: number;
        deadline?: string;
        currentAmount?: number;
        status?: string;
    }): Promise<{
        id: any;
        accountId: any;
        userId: any;
        name: any;
        targetAmount: number;
        currentAmount: number;
        currencyCode: any;
        deadline: any;
        status: any;
        aiPlan: any;
        createdAt: any;
        updatedAt: any;
    }>;
    deleteGoal(req: AuthenticatedRequest, id: string): Promise<{
        success: boolean;
    }>;
    getGoalContributions(req: AuthenticatedRequest, id: string): Promise<{
        id: string;
        goalId: string;
        accountId: string;
        userId: string;
        amount: number;
        currencyCode: string;
        note: string | null;
        createdAt: Date;
    }[]>;
    regenerateGoalPlan(req: AuthenticatedRequest, id: string): Promise<{
        goal: {
            id: any;
            accountId: any;
            userId: any;
            name: any;
            targetAmount: number;
            currentAmount: number;
            currencyCode: any;
            deadline: any;
            status: any;
            aiPlan: any;
            createdAt: any;
            updatedAt: any;
        };
        plan: {
            checkpoints: import("./services/goal-plan.util").GoalCheckpoint[];
            categoryLimits: import("./services/goal-plan.util").GoalCategoryLimit[];
            summary: string;
            monthlyContribution: number;
            weeklyContribution: number;
            estimatedCompletionDate: string;
            feasibility: import("./services/goal-plan.util").GoalFeasibility;
        };
    }>;
}
