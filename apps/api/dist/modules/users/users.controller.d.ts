import { UsersService } from './users.service';
import { AuthenticatedRequest } from '../../common/types';
import { TelegramLinkService } from '../telegram/telegram-link.service';
import { TelegramBotService } from '../telegram/telegram-bot.service';
import { WhatsAppLinkService } from '../whatsapp/whatsapp-link.service';
import { SlackLinkService } from '../slack/slack-link.service';
import { CacheService } from '../../common/cache/cache.service';
import { VoiceDigestService } from '../voice-digest/voice-digest.service';
import type { SettleMethod } from '@budget/shared-types';
import { ReplaceUserPaymentMethodsDto, UpdateVoiceDigestDto } from './dto';
import { AcquisitionDto } from '../auth/dto';
declare const PROFILE_FIELDS: readonly ["name", "currencyCode", "timezone", "language", "contributeCommunityPrices", "themeMode", "accentColor", "paymentMethod", "paymentHandle", "inflationCountry"];
type ProfileField = (typeof PROFILE_FIELDS)[number];
export declare function pickProfileFields<T extends Partial<Record<ProfileField, unknown>>>(body: T): Pick<T, ProfileField>;
export declare class UsersController {
    private readonly usersService;
    private readonly telegramLinkService;
    private readonly telegramBotService;
    private readonly whatsAppLinkService;
    private readonly slackLinkService;
    private readonly cache;
    private readonly voiceDigestService;
    constructor(usersService: UsersService, telegramLinkService: TelegramLinkService, telegramBotService: TelegramBotService, whatsAppLinkService: WhatsAppLinkService, slackLinkService: SlackLinkService, cache: CacheService, voiceDigestService: VoiceDigestService);
    getProfile(req: AuthenticatedRequest): Promise<{
        id: string;
        email: string;
        name: string;
        currencyCode: string;
        timezone: string;
        aiResponseMode: string;
        aiModel: string;
        contributeCommunityPrices: boolean;
        themeMode: string;
        accentColor: string | null;
        paymentMethod: import(".prisma/client").$Enums.SettleMethod | null;
        paymentHandle: string | null;
        paymentMethods: {
            method: SettleMethod;
            handle: string;
        }[];
        inflationCountry: string | null;
        leafletConsentNoticeAt: Date | null;
        createdAt: Date;
        isAdmin: boolean;
    }>;
    replacePaymentMethods(req: AuthenticatedRequest, body: ReplaceUserPaymentMethodsDto): Promise<{
        paymentMethods: {
            method: SettleMethod;
            handle: string;
        }[];
    }>;
    search(req: AuthenticatedRequest, q: string): Promise<{
        id: string;
        name: string;
        email: string;
    }[]>;
    updateProfile(req: AuthenticatedRequest, body: {
        name?: string;
        currencyCode?: string;
        timezone?: string;
        language?: string;
        contributeCommunityPrices?: boolean;
        themeMode?: string;
        accentColor?: string | null;
        paymentMethod?: SettleMethod | null;
        paymentHandle?: string | null;
        inflationCountry?: string | null;
        leafletConsentNoticeAt?: 'now';
    }): Promise<{
        id: string;
        email: string;
        name: string;
        currencyCode: string;
        timezone: string;
        contributeCommunityPrices: boolean;
        themeMode: string;
        accentColor: string | null;
        paymentMethod: import(".prisma/client").$Enums.SettleMethod | null;
        paymentHandle: string | null;
        inflationCountry: string | null;
        leafletConsentNoticeAt: Date | null;
    }>;
    updateAiResponseMode(req: AuthenticatedRequest, body: {
        mode: string;
    }): Promise<{
        success: boolean;
        mode: string;
    }>;
    updateAiModel(req: AuthenticatedRequest, body: {
        model: string;
    }): Promise<{
        success: boolean;
        model: string;
    }>;
    updatePushToken(req: AuthenticatedRequest, body: {
        pushToken: string | null;
    }): Promise<{
        success: boolean;
    }>;
    updateAcquisition(req: AuthenticatedRequest, body: AcquisitionDto): Promise<void>;
    getNotificationPreferences(req: AuthenticatedRequest): Promise<{
        budgetAlerts: boolean;
        sharedAccountActivity: boolean;
        debtReminders: boolean;
        recurringExpenses: boolean;
        subscriptionRenewals: boolean;
        anomalyAlerts: boolean;
        trackingGap: boolean;
        purchaseRequests: boolean;
        tripSettleUp: boolean;
        shoppingReminders: boolean;
        shoppingDeals: boolean;
        inflationShield: boolean;
        monthlyWrapped: boolean;
        groupActivity: boolean;
        groupReminders: boolean;
        leafletPromos: boolean;
        quietHoursEnabled: boolean;
        quietHoursStart: number;
        quietHoursEnd: number;
    }>;
    updateNotificationPreferences(req: AuthenticatedRequest, body: {
        budgetAlerts?: boolean;
        sharedAccountActivity?: boolean;
        debtReminders?: boolean;
        recurringExpenses?: boolean;
        subscriptionRenewals?: boolean;
        anomalyAlerts?: boolean;
        trackingGap?: boolean;
        purchaseRequests?: boolean;
        tripSettleUp?: boolean;
        shoppingReminders?: boolean;
        shoppingDeals?: boolean;
        inflationShield?: boolean;
        monthlyWrapped?: boolean;
        groupActivity?: boolean;
        groupReminders?: boolean;
        leafletPromos?: boolean;
        quietHoursEnabled?: boolean;
        quietHoursStart?: number;
        quietHoursEnd?: number;
    }): Promise<{
        budgetAlerts: boolean;
        sharedAccountActivity: boolean;
        debtReminders: boolean;
        recurringExpenses: boolean;
        subscriptionRenewals: boolean;
        anomalyAlerts: boolean;
        trackingGap: boolean;
        purchaseRequests: boolean;
        tripSettleUp: boolean;
        shoppingReminders: boolean;
        shoppingDeals: boolean;
        inflationShield: boolean;
        monthlyWrapped: boolean;
        groupActivity: boolean;
        groupReminders: boolean;
        leafletPromos: boolean;
        quietHoursEnabled: boolean;
        quietHoursStart: number;
        quietHoursEnd: number;
    }>;
    getVoiceDigestSettings(req: AuthenticatedRequest): Promise<import("@budget/shared-types").VoiceDigestSettings>;
    updateVoiceDigestSettings(req: AuthenticatedRequest, body: UpdateVoiceDigestDto): Promise<import("@budget/shared-types").VoiceDigestSettings>;
    deleteAccount(req: AuthenticatedRequest): Promise<{
        success: boolean;
    }>;
    generateTelegramLinkCode(req: AuthenticatedRequest): Promise<{
        code: string;
        expiresAt: string;
        botUsername: string;
    }>;
    getTelegramLinkStatus(req: AuthenticatedRequest): Promise<{
        linked: boolean;
        telegramUsername?: undefined;
        linkedAt?: undefined;
    } | {
        linked: boolean;
        telegramUsername: string | null;
        linkedAt: string;
    }>;
    unlinkTelegram(req: AuthenticatedRequest): Promise<{
        success: boolean;
    }>;
    generateWhatsAppLinkCode(req: AuthenticatedRequest): Promise<{
        code: string;
        expiresAt: string;
        waPhoneNumber: string;
    }>;
    getWhatsAppLinkStatus(req: AuthenticatedRequest): Promise<{
        linked: boolean;
        waPhoneNumber?: undefined;
        waProfileName?: undefined;
        linkedAt?: undefined;
    } | {
        linked: boolean;
        waPhoneNumber: string;
        waProfileName: string | null;
        linkedAt: string;
    }>;
    unlinkWhatsApp(req: AuthenticatedRequest): Promise<{
        success: boolean;
    }>;
    generateSlackLinkCode(req: AuthenticatedRequest): Promise<{
        code: string;
        expiresAt: string;
    }>;
    getSlackLinkStatus(req: AuthenticatedRequest): Promise<{
        linked: boolean;
        slackProfileName?: undefined;
        linkedAt?: undefined;
    } | {
        linked: boolean;
        slackProfileName: string | null;
        linkedAt: string;
    }>;
    unlinkSlack(req: AuthenticatedRequest): Promise<{
        success: boolean;
    }>;
}
export {};
