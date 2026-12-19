import { Controller, Get, Post, Put, Patch, Delete, Body, Query, UseGuards, Req, NotFoundException, BadRequestException, HttpCode } from '@nestjs/common';
import { ThrottlerGuard, Throttle } from '@nestjs/throttler';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccountContextGuard } from '../../common/middleware/account-context.middleware';
import { AuthenticatedRequest } from '../../common/types';
import { TelegramLinkService } from '../telegram/telegram-link.service';
import { TelegramBotService } from '../telegram/telegram-bot.service';
import { WhatsAppLinkService } from '../whatsapp/whatsapp-link.service';
import { SlackLinkService } from '../slack/slack-link.service';
import { CacheService } from '../../common/cache/cache.service';
import { validateInflationCountry } from '../insights/real-salary/real-salary.validation';
import { VoiceDigestService } from '../voice-digest/voice-digest.service';
import type { SettleMethod } from '@budget/shared-types';
import { ReplaceUserPaymentMethodsDto, UpdateVoiceDigestDto } from './dto';
import { AcquisitionDto } from '../auth/dto';

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const THEME_MODES = ['light', 'dark', 'system'];
const PAYMENT_METHODS: SettleMethod[] = ['blik', 'revolut', 'paypal', 'cash', 'other'];
// PAYMENT_METHODS above and this regex must both stay byte-for-byte identical to
// AccountMemberPaymentInfoDto.paymentMethod's @IsIn list and .paymentHandle's
// regex in modules/accounts/dto/index.ts (trip settle-up) so the two payment-handle
// paths — user-level (this file) and account-member-level (trip wallet) — cannot
// drift apart. `+` and space are deliberate: BLIK handles are phone numbers.
const PAYMENT_HANDLE_REGEX = /^[A-Za-z0-9+ ._-]{1,50}$/;

/** The profile fields `PATCH /users/me` accepts; every other key in the body is dropped. */
const PROFILE_FIELDS = [
  'name', 'currencyCode', 'timezone', 'language', 'contributeCommunityPrices', 'themeMode',
  'accentColor', 'paymentMethod', 'paymentHandle', 'inflationCountry',
] as const;
type ProfileField = (typeof PROFILE_FIELDS)[number];

export function pickProfileFields<T extends Partial<Record<ProfileField, unknown>>>(body: T): Pick<T, ProfileField> {
  const out: Partial<T> = {};
  for (const key of PROFILE_FIELDS) {
    if (body && Object.prototype.hasOwnProperty.call(body, key)) out[key] = body[key];
  }
  return out as Pick<T, ProfileField>;
}

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly telegramLinkService: TelegramLinkService,
    private readonly telegramBotService: TelegramBotService,
    private readonly whatsAppLinkService: WhatsAppLinkService,
    private readonly slackLinkService: SlackLinkService,
    private readonly cache: CacheService,
    private readonly voiceDigestService: VoiceDigestService,
  ) {}

  @Get('me')
  async getProfile(@Req() req: AuthenticatedRequest) {
    const user = await this.usersService.findById(req.user.id);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    // `lastSyncAt` is stamped for every authenticated request by JwtStrategy →
    // LastActiveService (throttled), so this route no longer stamps it itself.
    const adminEmails = (process.env.ADMIN_EMAILS || '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    const paymentMethods = await this.usersService.getPaymentMethods(user.id);

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      currencyCode: user.currencyCode,
      timezone: user.timezone,
      aiResponseMode: user.aiResponseMode,
      aiModel: user.aiModel,
      contributeCommunityPrices: user.contributeCommunityPrices,
      themeMode: user.themeMode,
      accentColor: user.accentColor,
      paymentMethod: user.paymentMethod,
      paymentHandle: user.paymentHandle,
      paymentMethods,
      inflationCountry: user.inflationCountry,
      leafletConsentNoticeAt: user.leafletConsentNoticeAt ?? null,
      createdAt: user.createdAt,
      isAdmin: adminEmails.includes(user.email.toLowerCase()),
    };
  }

  /**
   * Replaces the whole payment-method list in one call — what a list-editing UI wants.
   * Guarded the same way as every other `/users/me` route (class-level `JwtAuthGuard`
   * only — this is a personal preference, not account-scoped, same precedent as the
   * legacy `paymentMethod`/`paymentHandle` pair on `PATCH me`).
   */
  @Put('me/payment-methods')
  async replacePaymentMethods(@Req() req: AuthenticatedRequest, @Body() body: ReplaceUserPaymentMethodsDto) {
    const paymentMethods = await this.usersService.replacePaymentMethods(
      req.user.id,
      body.paymentMethods.map((m) => ({ method: m.method, handle: m.handle })),
    );
    return { paymentMethods };
  }

  @Get('search')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  async search(@Req() req: AuthenticatedRequest, @Query('q') q: string) {
    return this.usersService.search(req.user.id, q ?? '');
  }

  @Patch('me')
  async updateProfile(
    @Req() req: AuthenticatedRequest,
    @Body() body: { name?: string; currencyCode?: string; timezone?: string; language?: string; contributeCommunityPrices?: boolean; themeMode?: string; accentColor?: string | null; paymentMethod?: SettleMethod | null; paymentHandle?: string | null; inflationCountry?: string | null; leafletConsentNoticeAt?: 'now' },
  ) {
    if (body.themeMode !== undefined && !THEME_MODES.includes(body.themeMode)) {
      throw new BadRequestException('Invalid themeMode');
    }
    if (body.accentColor !== undefined && body.accentColor !== null && !HEX_COLOR.test(body.accentColor)) {
      throw new BadRequestException('Invalid accentColor');
    }
    if (body.paymentMethod !== undefined && body.paymentMethod !== null && !PAYMENT_METHODS.includes(body.paymentMethod)) {
      throw new BadRequestException('Invalid paymentMethod');
    }
    if (body.paymentHandle !== undefined && body.paymentHandle !== null && !PAYMENT_HANDLE_REGEX.test(body.paymentHandle)) {
      throw new BadRequestException('Invalid paymentHandle');
    }
    if (body.inflationCountry !== undefined) {
      body.inflationCountry = validateInflationCountry(body.inflationCountry);
    }
    // Gazetka match consent notice: the client can only say "seen now" — the server picks the time.
    // Opting in to community prices also counts as seeing it, because that copy mentions leaflets.
    // Only these fields may be set here (ABA-807). The body is an inline type, which the
    // global ValidationPipe cannot whitelist, so spreading it once let a caller write ANY
    // User column — isVerified, email, isActive, defaultAccountId — into prisma.user.update.
    const { leafletConsentNoticeAt } = body;
    const profile = pickProfileFields(body);
    if (leafletConsentNoticeAt !== undefined && leafletConsentNoticeAt !== 'now') {
      throw new BadRequestException("Invalid leafletConsentNoticeAt (only 'now' is accepted)");
    }
    const data: Parameters<UsersService['update']>[1] = { ...profile };
    if (leafletConsentNoticeAt === 'now' || profile.contributeCommunityPrices === true) {
      data.leafletConsentNoticeAt = new Date();
    }
    const user = await this.usersService.update(req.user.id, data);
    if (body.inflationCountry !== undefined || body.timezone !== undefined) {
      // Every account's real-salary answer depends on the user's country, which
      // is guessed from the timezone when no inflationCountry is set.
      for (const accountId of await this.usersService.listAccountIds(req.user.id)) {
        await this.cache.delByPrefix(`rs:${accountId}:`);
      }
    }
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      currencyCode: user.currencyCode,
      timezone: user.timezone,
      contributeCommunityPrices: user.contributeCommunityPrices,
      themeMode: user.themeMode,
      accentColor: user.accentColor,
      paymentMethod: user.paymentMethod,
      paymentHandle: user.paymentHandle,
      inflationCountry: user.inflationCountry,
      leafletConsentNoticeAt: user.leafletConsentNoticeAt,
    };
  }

  @Patch('me/ai-response-mode')
  async updateAiResponseMode(@Req() req: AuthenticatedRequest, @Body() body: { mode: string }) {
    await this.usersService.updateAiResponseMode(req.user.id, body.mode);
    return { success: true, mode: body.mode };
  }

  @Patch('me/ai-model')
  async updateAiModel(@Req() req: AuthenticatedRequest, @Body() body: { model: string }) {
    await this.usersService.updateAiModel(req.user.id, body.model);
    return { success: true, model: body.model };
  }

  @Patch('me/push-token')
  async updatePushToken(@Req() req: AuthenticatedRequest, @Body() body: { pushToken: string | null }) {
    await this.usersService.updatePushToken(req.user.id, body.pushToken);
    return { success: true };
  }

  @Patch('me/acquisition')
  @HttpCode(204)
  async updateAcquisition(@Req() req: AuthenticatedRequest, @Body() body: AcquisitionDto) {
    await this.usersService.updateAcquisition(req.user.id, body);
  }

  @Get('me/notification-preferences')
  async getNotificationPreferences(@Req() req: AuthenticatedRequest) {
    return this.usersService.getNotificationPreferences(req.user.id);
  }

  @Patch('me/notification-preferences')
  async updateNotificationPreferences(
    @Req() req: AuthenticatedRequest,
    @Body() body: { budgetAlerts?: boolean; sharedAccountActivity?: boolean; debtReminders?: boolean; recurringExpenses?: boolean; subscriptionRenewals?: boolean; anomalyAlerts?: boolean; trackingGap?: boolean; purchaseRequests?: boolean; tripSettleUp?: boolean; shoppingReminders?: boolean; shoppingDeals?: boolean; inflationShield?: boolean; monthlyWrapped?: boolean; monthEndCloseout?: boolean; groupActivity?: boolean; groupReminders?: boolean; leafletPromos?: boolean; quietHoursEnabled?: boolean; quietHoursStart?: number; quietHoursEnd?: number; nudgesPausedUntil?: string | null },
  ) {
    return this.usersService.updateNotificationPreferences(req.user.id, body);
  }

  /**
   * Weekly voice digest settings (ABA voice-digest Tasks 9/11) — user-level, no
   * `AccountContextGuard`: the digest already resolves its own account per run
   * (the channel link's `defaultAccountId`, re-checked for membership), so
   * these routes don't need `X-Account-Id` at all. Declared here, before the
   * literal Telegram/WhatsApp/Slack sub-paths below and well before any future
   * `:id`-style route, so a param route can never swallow `me/voice-digest`.
   */
  @Get('me/voice-digest')
  async getVoiceDigestSettings(@Req() req: AuthenticatedRequest) {
    return this.voiceDigestService.getSettings(req.user.id);
  }

  @Patch('me/voice-digest')
  async updateVoiceDigestSettings(@Req() req: AuthenticatedRequest, @Body() body: UpdateVoiceDigestDto) {
    return this.voiceDigestService.updateSettings(req.user.id, body);
  }

  @Delete('me')
  async deleteAccount(@Req() req: AuthenticatedRequest) {
    await this.usersService.deactivate(req.user.id);
    return { success: true };
  }

  // ── Telegram ──

  @Post('me/telegram-link-code')
  @UseGuards(AccountContextGuard)
  async generateTelegramLinkCode(@Req() req: AuthenticatedRequest) {
    const result = await this.telegramLinkService.generateCode(req.user.id, req.accountId);
    return {
      code: result.code,
      expiresAt: result.expiresAt.toISOString(),
      botUsername: result.botUsername || this.telegramBotService.getBotUsername(),
    };
  }

  @Get('me/telegram-link')
  async getTelegramLinkStatus(@Req() req: AuthenticatedRequest) {
    const link = await this.telegramLinkService.getLinkByUserId(req.user.id);
    if (!link) {
      return { linked: false };
    }
    return {
      linked: true,
      telegramUsername: link.telegramUsername,
      linkedAt: link.createdAt.toISOString(),
    };
  }

  @Delete('me/telegram-link')
  async unlinkTelegram(@Req() req: AuthenticatedRequest) {
    await this.telegramLinkService.unlinkByUserId(req.user.id);
    return { success: true };
  }

  // ── WhatsApp ──

  @Post('me/whatsapp-link-code')
  @UseGuards(AccountContextGuard)
  async generateWhatsAppLinkCode(@Req() req: AuthenticatedRequest) {
    const result = await this.whatsAppLinkService.generateCode(req.user.id, req.accountId);
    return {
      code: result.code,
      expiresAt: result.expiresAt.toISOString(),
      waPhoneNumber: result.waPhoneNumber,
    };
  }

  @Get('me/whatsapp-link')
  async getWhatsAppLinkStatus(@Req() req: AuthenticatedRequest) {
    const link = await this.whatsAppLinkService.getLinkByUserId(req.user.id);
    if (!link) {
      return { linked: false };
    }
    return {
      linked: true,
      waPhoneNumber: link.waPhoneNumber,
      waProfileName: link.waProfileName,
      linkedAt: link.createdAt.toISOString(),
    };
  }

  @Delete('me/whatsapp-link')
  async unlinkWhatsApp(@Req() req: AuthenticatedRequest) {
    await this.whatsAppLinkService.unlinkByUserId(req.user.id);
    return { success: true };
  }

  // ── Slack ──

  @Post('me/slack-link-code')
  @UseGuards(AccountContextGuard)
  async generateSlackLinkCode(@Req() req: AuthenticatedRequest) {
    const result = await this.slackLinkService.generateCode(req.user.id, req.accountId);
    return { code: result.code, expiresAt: result.expiresAt.toISOString() };
  }

  @Get('me/slack-link')
  async getSlackLinkStatus(@Req() req: AuthenticatedRequest) {
    const link = await this.slackLinkService.getLinkByUserId(req.user.id);
    if (!link) return { linked: false };
    return {
      linked: true,
      slackProfileName: link.slackProfileName,
      linkedAt: link.createdAt.toISOString(),
    };
  }

  @Delete('me/slack-link')
  async unlinkSlack(@Req() req: AuthenticatedRequest) {
    await this.slackLinkService.unlinkByUserId(req.user.id);
    return { success: true };
  }
}
