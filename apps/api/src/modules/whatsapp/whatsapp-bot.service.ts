import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { AccountMoveHandler } from './handlers/account-move.handler';
import Redis from 'ioredis';
import { WhatsAppLinkService } from './whatsapp-link.service';
import { WhatsAppClientService } from './whatsapp-client.service';
import { CommandHandler } from './handlers/command.handler';
import { ChatHandler } from './handlers/chat.handler';
import { ExpenseHandler } from './handlers/expense.handler';
import { IncomeHandler } from './handlers/income.handler';
import { CategoryHandler } from './handlers/category.handler';
import { VoiceHandler } from './handlers/voice.handler';
import { PhotoHandler } from './handlers/photo.handler';
import { PurchaseRequestHandler } from './handlers/purchase-request.handler';
import { CategorizeHandler } from './handlers/categorize.handler';
import { GroupHandler } from './handlers/group.handler';
import { StatsHandler } from './handlers/stats.handler';
import { WhatsAppDigestSender } from './digest/whatsapp-digest.sender';
import { VoiceDigestService } from '../voice-digest/voice-digest.service';
import { parseCommand } from './helpers/parse-command';
import { t } from './helpers/i18n';
import { WA_REDIS, WaMessage, WaStatus, WaWebhookBody, WhatsAppUserState } from './types';

const PHONE_RE = /^\d{7,15}$/;

/** Graph error codes seen in async `statuses[]` for a digest message. */
const GRAPH_CODE_RECIPIENT_BLOCKED = 131026;
const GRAPH_CODE_OUTSIDE_WINDOW = 131047;

@Injectable()
export class WhatsAppBotService {
  private readonly logger = new Logger(WhatsAppBotService.name);

  constructor(
    private readonly linkService: WhatsAppLinkService,
    private readonly client: WhatsAppClientService,
    private readonly commandHandler: CommandHandler,
    private readonly chatHandler: ChatHandler,
    private readonly expenseHandler: ExpenseHandler,
    private readonly incomeHandler: IncomeHandler,
    private readonly categoryHandler: CategoryHandler,
    private readonly voiceHandler: VoiceHandler,
    private readonly photoHandler: PhotoHandler,
    private readonly purchaseRequestHandler: PurchaseRequestHandler,
    private readonly categorizeHandler: CategorizeHandler,
    private readonly digestSender: WhatsAppDigestSender,
    @Inject(WA_REDIS) private readonly redis: Redis,
    private readonly voiceDigestService: VoiceDigestService,
    private readonly groupHandler: GroupHandler,
    private readonly statsHandler: StatsHandler,
    @Optional() private readonly accountMoveHandler?: AccountMoveHandler,
  ) {}

  async handleUpdate(body: WaWebhookBody): Promise<void> {
    const value = body?.entry?.[0]?.changes?.[0]?.value;
    if (!value) return;

    // statuses[] are delivery receipts for messages WE sent. Only failed
    // digest messages matter (a block usually arrives here, not at send time).
    for (const status of value.statuses ?? []) {
      await this.handleStatus(status);
    }

    const messages = value.messages ?? [];
    if (messages.length === 0) return;

    const contacts = value.contacts ?? [];

    for (const msg of messages) {
      // Defensive filters (spec §4): non-E.164 from, group payloads, catalog interactions
      if (typeof msg.from !== 'string' || !PHONE_RE.test(msg.from)) {
        this.logger.debug(`Skipping message from non-phone: ${msg.from}`);
        continue;
      }
      if (
        msg.type === 'audio' ||
        msg.type === 'voice' ||
        msg.type === 'image' ||
        msg.type === 'document'
      ) {
        // WaMediaMessage may carry `context.referred_product` (catalog) — drop
        if ((msg as { context?: { referred_product?: unknown } }).context?.referred_product) {
          continue;
        }
      }

      const profileName = contacts.find((c) => c.wa_id === msg.from)?.profile?.name;
      await this.processMessage(msg, profileName);
    }
  }

  private async handleStatus(status: WaStatus): Promise<void> {
    if (status?.status !== 'failed' || typeof status.id !== 'string') return;
    const codes = (status.errors ?? []).map((e) => e?.code);
    try {
      if (codes.includes(GRAPH_CODE_RECIPIENT_BLOCKED)) {
        const userId = await this.digestSender.takeDigestRecipient(status.id);
        if (userId) await this.voiceDigestService.handleBlocked(userId, 'whatsapp');
        return;
      }
      if (codes.includes(GRAPH_CODE_OUTSIDE_WINDOW)) {
        // Rare given the 23 h window margin; no template retry from a status.
        this.logger.warn(`WhatsApp message ${status.id} failed async with 131047 (outside the 24h window)`);
      }
    } catch (err) {
      this.logger.warn(
        `WhatsApp status handling failed for ${status.id}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  private async processMessage(msg: WaMessage, profileName?: string): Promise<void> {
    // Idempotency: dedup by message id, 24h TTL
    const setOk = await this.redis.set(`wa:msg:${msg.id}`, '1', 'EX', 86400, 'NX');
    if (setOk !== 'OK') {
      this.logger.debug(`Duplicate inbound dropped: ${msg.id}`);
      return;
    }

    // WhatsApp delivers `from` without leading '+'. Our DB stores E.164 with '+'.
    const waPhone = `+${msg.from}`;

    // Resolve user state from active link, if any
    const link = await this.linkService.getLink(waPhone);
    const userState: WhatsAppUserState | undefined = link
      ? {
          userId: link.userId,
          accountId: link.defaultAccountId,
          accountRole: link.accountRole,
          accountName: link.account?.name ?? '',
          multiAccount: link.multiAccount,
          conversationId: link.conversationId,
          currencyCode: link.user.currencyCode,
          language: link.user.language || 'en',
          waPhoneNumber: waPhone,
        }
      : undefined;

    // Fire-and-forget activity tracking
    if (link) {
      void this.linkService.updateLastInbound(waPhone);
    }

    try {
      await this.dispatch(msg, waPhone, userState, profileName);
    } catch (err) {
      this.logger.error(
        `Handler crash on msg ${msg.id}: ${err instanceof Error ? err.stack || err.message : err}`,
      );
      try {
        await this.client.sendText(waPhone, t('somethingWrong', userState?.language));
      } catch {
        // Last-ditch reply failed too — swallow, already logged
      }
    }
  }

  private async dispatch(
    msg: WaMessage,
    waPhone: string,
    userState: WhatsAppUserState | undefined,
    profileName?: string,
  ): Promise<void> {
    // Interactive replies (button/list taps) — always require a linked user
    if (msg.type === 'interactive') {
      if (!userState) {
        await this.client.sendText(waPhone, t('linkFirst'));
        return;
      }
      const id =
        msg.interactive.type === 'button_reply'
          ? msg.interactive.button_reply.id
          : msg.interactive.list_reply.id;
      await this.routeCallback(id, userState);
      return;
    }

    // Template quick-reply taps (e.g. the digest's "Listen") arrive as
    // `type: 'button'` carrying the payload — same callback router.
    if (msg.type === 'button') {
      if (!userState) {
        await this.client.sendText(waPhone, t('linkFirst'));
        return;
      }
      await this.routeCallback(msg.button.payload, userState);
      return;
    }

    // Voice / audio
    if (msg.type === 'voice' || msg.type === 'audio') {
      if (!userState) {
        await this.client.sendText(waPhone, t('linkFirst'));
        return;
      }
      await this.voiceHandler.handle(msg, userState);
      return;
    }

    // Image
    if (msg.type === 'image') {
      if (!userState) {
        await this.client.sendText(waPhone, t('linkFirst'));
        return;
      }
      await this.photoHandler.handleImage(msg, userState);
      return;
    }

    // Document
    if (msg.type === 'document') {
      if (!userState) {
        await this.client.sendText(waPhone, t('linkFirst'));
        return;
      }
      await this.photoHandler.handleDocument(msg, userState);
      return;
    }

    // Text — link command (works without user) OR awaiting-date OR commands OR AI chat
    if (msg.type === 'text') {
      const text = msg.text.body;
      const parsed = parseCommand(text);

      // `link CODE` is the only command we accept BEFORE the user is linked
      if (parsed?.command === 'link') {
        await this.commandHandler.handleLink(waPhone, parsed.args, profileName);
        return;
      }

      if (!userState) {
        await this.client.sendText(waPhone, t('welcomeNew', undefined));
        return;
      }

      // Photo handler may be in "awaiting date" mode — check first
      // Receipt line corrections first, then the date. The two modes are mutually
      // exclusive (entering one clears the other), so the order only decides which
      // check runs first.
      if (await this.photoHandler.handleItemEditInput(text, userState)) return;
      // The odometer for "Add to fuel log" — the third, equally exclusive mode (ABA-830).
      if (await this.photoHandler.handleFuelOdometerInput(text, userState)) return;
      const consumed = await this.photoHandler.handleDateInput(text, userState);
      if (consumed) return;

      if (parsed) {
        switch (parsed.command) {
          case 'expense':
            return this.expenseHandler.handle(parsed.args, userState);
          case 'income':
            return this.incomeHandler.handle(parsed.args, userState);
          case 'help':
            return this.commandHandler.handleHelp(userState);
          case 'unlink':
            return this.commandHandler.handleUnlink(userState);
          case 'account':
          case 'menu':
            return this.commandHandler.handleAccount(userState);
          case 'newchat':
            return this.commandHandler.handleNewChat(userState);
          case 'usage':
            return this.commandHandler.handleUsage(userState);
          case 'category':
            return this.categoryHandler.handle(parsed.args, userState);
          case 'categories':
            return this.categoryHandler.handleList(userState);
          case 'categorize':
            return this.categorizeHandler.handle(userState);
          case 'digest':
            return this.commandHandler.handleDigest(parsed.args, userState);
          case 'stats':
            return this.statsHandler.handle(userState);
          case 'group':
            return this.groupHandler.handle(parsed.args, msg.id, userState);
        }
      }

      // Anything else → AI chat
      await this.chatHandler.handleText(text, userState);
    }
  }

  private async routeCallback(id: string, userState: WhatsAppUserState): Promise<void> {
    const sepIdx = id.indexOf('--');
    if (sepIdx < 0) {
      this.logger.warn(`Callback id missing '--' separator: ${id}`);
      return;
    }
    const prefix = id.slice(0, sepIdx);
    const payload = id.slice(sepIdx + 2);

    switch (prefix) {
      case 'ca':
        return this.chatHandler.handleConfirmCallback(payload, userState);
      case 'ra':
        return this.chatHandler.handleRejectCallback(payload, userState);
      case 'account':
        return this.commandHandler.handleAccountCallback(payload, userState);
      case 'cat_e':
        return this.categoryHandler.handleTypeCallback('expense', payload, userState);
      case 'cat_i':
        return this.categoryHandler.handleTypeCallback('income', payload, userState);
      case 'cat_d':
        return this.categoryHandler.handleDeleteCallback(payload, userState);
      case 'receipt_add':
        return this.photoHandler.handleReceiptAddCallback(payload, userState);
      // Merge question on a receipt with a matching expense (ABA-744).
      case 'receipt_merge':
        return this.photoHandler.handleReceiptAddCallback(payload, userState, 'merge');
      case 'receipt_keep':
        return this.photoHandler.handleReceiptAddCallback(payload, userState, 'keep');
      case 'receipt_edit':
        return this.photoHandler.handleEditMenuCallback(payload, userState);
      case 'receipt_items':
        return this.photoHandler.handleItemsCallback(payload, userState);
      case 'receipt_date':
        return this.photoHandler.handleDateCallback(payload, userState);
      // Duplicate-warning callbacks (ABA-603).
      case 'receipt_rescan':
        return this.photoHandler.handleRescanCallback(payload, userState);
      case 'receipt_rescan_x':
        return this.photoHandler.handleRescanCancelCallback(payload, userState);
      case 'receipt_cancel':
        return this.photoHandler.handleReceiptCancelCallback(payload, userState);
      // Long receipt in several photos: `receipt_part--{receiptId}--{tmpId}` / `receipt_new--{tmpId}`.
      case 'receipt_part': {
        const [receiptId, tmpId] = payload.split('--');
        if (!receiptId || !tmpId) return;
        return this.photoHandler.handlePartCallback(receiptId, tmpId, userState);
      }
      case 'receipt_new':
        return this.photoHandler.handleNewReceiptCallback(payload, userState);
      // "Add to fuel log" after a fuel receipt (ABA-830): `fuel_log--{offerId}` / `fuel_skip--{offerId}`.
      // "Move to the account this shop usually goes to" after a save (ABA-948): `acct_move--{offerId}`.
      case 'acct_move':
        return this.accountMoveHandler?.handleCallback(payload, userState);
      case 'fuel_log':
        return this.photoHandler.handleFuelLogCallback(payload, userState);
      case 'fuel_skip':
        return this.photoHandler.handleFuelSkipCallback(payload, userState);
      case 'pr_approve':
      case 'pr_reject':
        return this.purchaseRequestHandler.handleCallback(prefix, payload, userState);
      case 'catz_y':
        return this.categorizeHandler.handleYes(Number(payload), userState);
      case 'catz_n':
        return this.categorizeHandler.handleNo(Number(payload), userState);
      case 'catz_s':
        return this.categorizeHandler.handleStop(Number(payload), userState);
      // Shared-group expense (ABA-658): picker row, confirm, cancel.
      case 'gp':
        return this.groupHandler.handlePick(payload, userState);
      case 'gc':
        return this.groupHandler.handleConfirm(payload, userState);
      case 'gx':
        return this.groupHandler.handleCancel(payload, userState);
      case 'st':
        return this.statsHandler.handleCallback(payload, userState);
      case 'sg':
        return this.statsHandler.handleGroupCallback(payload, userState);
      // Ad-hoc chart alternative ("Show as category «X»"); `ca` is the AI chat confirm.
      case 'cha':
        return this.statsHandler.handleAltCallback(payload, userState);
      case 'vd':
        return this.handleDigestCallback(payload, userState);
      default:
        this.logger.warn(`Unknown callback prefix: ${prefix}`);
    }
  }

  /**
   * `vd--listen` — the WhatsApp digest template's quick-reply button (see
   * `WhatsAppDigestSender.deliverPending`, ABA voice-digest Task 8/10).
   * `deliverPending` returns false when the pending digest already expired
   * (or another concurrent tap already claimed it) — reply `digestExpired`
   * so the user isn't left staring at a button that silently did nothing.
   */
  private async handleDigestCallback(payload: string, userState: WhatsAppUserState): Promise<void> {
    if (payload !== 'listen') {
      this.logger.warn(`Unknown vd callback payload: ${payload}`);
      return;
    }

    const delivered = await this.digestSender.deliverPending(userState.userId);
    if (!delivered) {
      await this.client.sendText(userState.waPhoneNumber, t('digestExpired', userState.language));
    }
  }
}

