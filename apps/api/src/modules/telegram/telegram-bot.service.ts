import { isStandby } from '../../common/standby';
import { registerCommandMenu } from './helpers/bot-commands';
import { Injectable, Logger, OnModuleInit, OnModuleDestroy, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Agent } from 'https';
import { Telegraf } from 'telegraf';
import { randomBytes, timingSafeEqual } from 'crypto';
import { PrismaService } from '../../database/prisma.service';
import { DigestUnavailableError } from '../voice-digest/digest-channel.registry';
import { TelegramLinkService } from './telegram-link.service';
import { CommandHandler } from './handlers/command.handler';
import { ExpenseHandler } from './handlers/expense.handler';
import { IncomeHandler } from './handlers/income.handler';
import { ChatHandler } from './handlers/chat.handler';
import { VoiceHandler } from './handlers/voice.handler';
import { PhotoHandler } from './handlers/photo.handler';
import { CategoryHandler } from './handlers/category.handler';
import { PurchaseRequestHandler } from './handlers/purchase-request.handler';
import { CategorizeHandler } from './handlers/categorize.handler';
import { GroupHandler } from './handlers/group.handler';
import { escapeHtml } from './helpers/format-telegram';
import { TelegramService } from './telegram.service';
import { StatsHandler } from './handlers/stats.handler';
import { ChartDigestHandler } from './handlers/chart-digest.handler';
import { AccountMoveHandler } from './handlers/account-move.handler';
import { BotContext } from './types';

const RETRY_BASE_MS = 5_000;
const RETRY_MAX_MS = 60_000;
/** Consecutive failed connection attempts before the ops channel is alerted. */
const ALERT_AFTER_FAILURES = 3;
/** A connection must last this long before the failure count is forgotten. */
const STABLE_AFTER_MS = 30_000;

@Injectable()
export class TelegramBotService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TelegramBotService.name);
  private bot: Telegraf<BotContext> | null = null;
  private botUsername: string = '';
  private webhookSecret: string | null = null;
  /** Null while connected, or when no token is configured. */
  private downSince: number | null = null;
  private failures = 0;
  private alerted = false;
  private stopped = false;
  private retryTimer: NodeJS.Timeout | null = null;
  private stableTimer: NodeJS.Timeout | null = null;

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly linkService: TelegramLinkService,
    private readonly commandHandler: CommandHandler,
    private readonly expenseHandler: ExpenseHandler,
    private readonly incomeHandler: IncomeHandler,
    private readonly chatHandler: ChatHandler,
    private readonly voiceHandler: VoiceHandler,
    private readonly photoHandler: PhotoHandler,
    private readonly categoryHandler: CategoryHandler,
    private readonly purchaseRequestHandler: PurchaseRequestHandler,
    private readonly categorizeHandler: CategorizeHandler,
    private readonly groupHandler: GroupHandler,
    private readonly statsHandler: StatsHandler,
    private readonly chartDigestHandler: ChartDigestHandler,
    @Optional() private readonly accountMoveHandler?: AccountMoveHandler,
    @Optional() private readonly ops?: TelegramService,
  ) {}

  async onModuleInit(): Promise<void> {
    const botToken = this.config.get<string>('TELEGRAM_BOT_TOKEN');
    if (!botToken) {
      this.logger.warn('Telegram bot token not configured — bot will not start');
      return;
    }

    this.downSince = Date.now();
    await this.connect(botToken);
  }

  /**
   * One connection attempt. Every failure, at startup or later, goes to
   * `onConnectionLost`, which schedules the next one: a single failed `getMe`
   * at boot used to leave the bot dead until the next restart.
   */
  private async connect(botToken: string): Promise<void> {
    try {
      // IPv4 only. With both families Node gives the IPv4 attempt 250 ms, and a
      // busy event loop during app startup overruns that; it then falls back to
      // IPv6, which the container has no route for, and the request fails.
      const bot = new Telegraf<BotContext>(botToken, {
        telegram: { agent: new Agent({ keepAlive: true, keepAliveMsecs: 10_000, family: 4 }) },
      });
      this.bot = bot;

      // Get bot info
      const botInfo = await bot.telegram.getMe();
      if (this.stopped) return;
      this.botUsername = botInfo.username || '';
      this.logger.log(`Bot username: @${this.botUsername}`);

      // A deploy's standby copy can send, but leaves receiving to the main one.
      if (isStandby()) {
        this.onConnected();
        return;
      }

      // Register middleware and handlers
      this.registerMiddleware();
      this.registerHandlers();
      // The Menu button's command list, so /account can be found (ABA-812).
      registerCommandMenu(bot.telegram).catch((err) => {
        this.logger.warn(`setMyCommands failed: ${err}`);
      });

      // Global error handler — without this, any unhandled error in a handler
      // bubbles out of the polling loop and rejects bot.launch().
      bot.catch((err, ctx) => {
        this.logger.error(
          `Unhandled bot error (update ${ctx.update.update_id}): ${err instanceof Error ? err.stack || err.message : err}`,
        );
      });

      // Start bot
      const webhookUrl = this.config.get<string>('TELEGRAM_WEBHOOK_URL');
      if (webhookUrl) {
        const fullUrl = `${webhookUrl}/telegram/webhook`;
        // Every webhook carries a secret: the configured one, or a random one
        // registered with Telegram for this process — without it the public
        // endpoint would accept forged updates impersonating any linked user.
        this.webhookSecret = this.config.get<string>('TELEGRAM_WEBHOOK_SECRET') || randomBytes(32).toString('hex');
        await bot.telegram.setWebhook(fullUrl, {
          secret_token: this.webhookSecret,
        });
        this.logger.log(`Telegram webhook set to ${fullUrl}`);
        this.onConnected();
      } else {
        // Long polling. `launch()` settles only when polling ends, so a
        // rejection here can also come hours later (409 conflict, 401).
        await bot.telegram.deleteWebhook();
        bot.launch().catch((err) => this.onConnectionLost(botToken, err));
        this.logger.log('Telegram bot started in long-polling mode');
        this.onConnected();
      }
    } catch (error) {
      this.onConnectionLost(botToken, error);
    }
  }

  private onConnected(): void {
    this.downSince = null;
    // Polling can die right after launch (409 while another instance polls).
    // Resetting the count at once would keep such a loop below the alert forever.
    this.stableTimer = setTimeout(() => {
      const wasOutage = this.failures >= ALERT_AFTER_FAILURES;
      this.failures = 0;
      this.alerted = false;
      // Sent even when the DOWN alert never got through, so no outage is silent.
      if (wasOutage) void this.ops?.sendMessage('✅ <b>Telegram bot is back</b>');
    }, STABLE_AFTER_MS);
    this.stableTimer.unref?.();
  }

  private onConnectionLost(botToken: string, error: unknown): void {
    if (this.stopped) return;
    if (this.stableTimer) clearTimeout(this.stableTimer);
    this.downSince ??= Date.now();
    this.failures += 1;
    const delay = Math.min(RETRY_BASE_MS * 2 ** (this.failures - 1), RETRY_MAX_MS);
    this.logger.error(`Telegram bot is down (attempt ${this.failures}), retrying in ${delay / 1000}s: ${error}`);
    if (this.failures >= ALERT_AFTER_FAILURES && !this.alerted) {
      this.alerted = true;
      void this.ops
        ?.sendMessage(
          `🚨 <b>Telegram bot is DOWN</b>\n\nUsers get no replies. Still retrying.\n<code>${escapeHtml(String(error)).slice(0, 500)}</code>`,
        )
        .then((sent) => {
          // Not delivered (Telegram itself unreachable): try again next failure.
          if (!sent) this.alerted = false;
        });
    }
    this.retryTimer = setTimeout(() => void this.connect(botToken), delay);
    this.retryTimer.unref?.();
  }

  /** For `/health/telegram-bot`: how long the bot has been unable to serve users. */
  getConnectionStatus(): { status: 'ok' | 'down' | 'unconfigured'; downSeconds: number } {
    if (!this.bot) return { status: 'unconfigured', downSeconds: 0 };
    if (this.downSince === null) return { status: 'ok', downSeconds: 0 };
    return { status: 'down', downSeconds: Math.floor((Date.now() - this.downSince) / 1000) };
  }

  async onModuleDestroy(): Promise<void> {
    this.stopped = true;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    if (this.stableTimer) clearTimeout(this.stableTimer);
    if (this.bot && !this.config.get<string>('TELEGRAM_WEBHOOK_URL')) {
      try {
        this.bot.stop('Module destroy');
      } catch {
        // Telegraf throws when polling never started, e.g. between retries.
      }
    }
  }

  getBotUsername(): string {
    return this.botUsername;
  }

  /**
   * Sends the weekly voice digest: the audio (when narration produced one),
   * then the text. Used by `TelegramDigestSender` — kept on the bot service
   * (not the sender) because only this class holds the live `Telegraf`
   * instance. A Telegraf send failure (e.g. 403 = user blocked the bot)
   * propagates to the caller unchanged; the sender is what classifies it.
   */
  async sendDigest(chatId: string, audio: Buffer | null, text: string): Promise<void> {
    if (!this.bot) {
      throw new DigestUnavailableError('Telegram bot is not configured');
    }
    if (audio) {
      await this.bot.telegram.sendVoice(chatId, { source: audio, filename: 'digest.ogg' });
    }
    await this.bot.telegram.sendMessage(chatId, text);
  }

  /**
   * Sends a chart image with its picker keyboard. Used by `TelegramChartSender`
   * (the bot service owns the live `Telegraf` instance). Send failures propagate.
   */
  async sendChartPhoto(
    chatId: string,
    png: Buffer,
    caption: string,
    replyMarkup: { inline_keyboard: { text: string; callback_data: string }[][] },
  ): Promise<void> {
    if (!this.bot) {
      throw new Error('Telegram bot is not configured');
    }
    await this.bot.telegram.sendPhoto(chatId, { source: png }, { caption: escapeHtml(caption), parse_mode: 'HTML', reply_markup: replyMarkup });
  }

  async sendChartText(chatId: string, text: string): Promise<void> {
    if (!this.bot) {
      throw new Error('Telegram bot is not configured');
    }
    await this.bot.telegram.sendMessage(chatId, text, { parse_mode: 'HTML' });
  }

  verifyWebhookSecret(token: string | undefined): boolean {
    // No secret means long-polling mode: Telegram sends nothing to the webhook,
    // so anything that arrives there is not from Telegram.
    if (!this.webhookSecret || !token) return false;
    const a = Buffer.from(token);
    const b = Buffer.from(this.webhookSecret);
    return a.length === b.length && timingSafeEqual(a, b);
  }

  async handleUpdate(body: unknown): Promise<void> {
    if (!this.bot) return;
    await this.bot.handleUpdate(body as Parameters<typeof this.bot.handleUpdate>[0]);
  }

  private registerMiddleware(): void {
    if (!this.bot) return;

    // Resolve user middleware — runs before every handler
    this.bot.use(async (ctx, next) => {
      const telegramUserId = ctx.from?.id ? String(ctx.from.id) : null;

      if (telegramUserId) {
        const link = await this.linkService.getLink(telegramUserId);
        if (link) {
          ctx.userState = {
            userId: link.userId,
            accountId: link.defaultAccountId,
            accountRole: link.accountRole,
            accountName: link.account?.name ?? '',
            multiAccount: link.multiAccount,
            conversationId: link.conversationId,
            currencyCode: link.user.currencyCode,
            language: link.user.language || 'en',
            telegramUserId,
          };
        }
      }

      return next();
    });
  }

  private registerHandlers(): void {
    if (!this.bot) return;

    // Commands (these work without authentication for /start, /link, /help)
    this.bot.command('start', (ctx) => this.commandHandler.handleStart(ctx));
    this.bot.command('link', (ctx) => this.commandHandler.handleLink(ctx));
    this.bot.command('help', (ctx) => this.commandHandler.handleHelp(ctx));

    // Commands that require authentication
    this.bot.command('unlink', (ctx) => this.commandHandler.handleUnlink(ctx));
    this.bot.command('expense', (ctx) => this.expenseHandler.handle(ctx));
    this.bot.command('income', (ctx) => this.incomeHandler.handle(ctx));
    this.bot.command('account', (ctx) => this.commandHandler.handleAccount(ctx));
    this.bot.command('newchat', (ctx) => this.commandHandler.handleNewChat(ctx));
    this.bot.command('category', (ctx) => this.categoryHandler.handle(ctx));
    this.bot.command('categories', (ctx) => this.categoryHandler.handleList(ctx));
    this.bot.command('usage', (ctx) => this.commandHandler.handleUsage(ctx));
    this.bot.command('categorize', (ctx) => this.categorizeHandler.handle(ctx));
    this.bot.command('digest', (ctx) => this.commandHandler.handleDigest(ctx));
    this.bot.command('group', (ctx) => this.groupHandler.handle(ctx));
    this.bot.command('stats', (ctx) => this.statsHandler.handle(ctx));
    this.bot.command('chartdigest', (ctx) => this.chartDigestHandler.handle(ctx));

    // Callback queries (inline keyboard buttons)
    this.bot.on('callback_query', async (ctx) => {
      if (!('data' in ctx.callbackQuery)) return;

      const data = ctx.callbackQuery.data;

      // Shared-group expense callbacks (ABA-658): picker, confirm, cancel
      if (data.startsWith('gp:')) {
        await this.groupHandler.handlePick(ctx, data.slice('gp:'.length));
        return;
      }
      if (data.startsWith('gc:')) {
        await this.groupHandler.handleConfirm(ctx, data.slice('gc:'.length));
        return;
      }
      if (data.startsWith('gx:')) {
        await this.groupHandler.handleCancel(ctx, data.slice('gx:'.length));
        return;
      }

      // Chart picker (/stats): st:<typeIdx>:<periodIdx>
      if (data.startsWith('st:')) {
        await this.statsHandler.handleCallback(ctx, data.slice('st:'.length));
        return;
      }
      // Chart picker group switch: sg:<groupIdx>:<typeIdx>:<periodIdx>
      if (data.startsWith('sg:')) {
        await this.statsHandler.handleGroupCallback(ctx, data.slice('sg:'.length));
        return;
      }
      // Ad-hoc chart alternative ("Show as category «X»"): cha:<id>
      if (data.startsWith('cha:')) {
        await this.statsHandler.handleAltCallback(ctx, data.slice('cha:'.length));
        return;
      }

      // Account switch callback
      if (data.startsWith('account:')) {
        const accountId = data.slice('account:'.length);
        await this.commandHandler.handleAccountCallback(ctx, accountId);
        return;
      }

      // AI chat confirm/reject callbacks (short IDs: "ca:<id>" / "ra:<id>")
      if (data.startsWith('ca:')) {
        const shortId = data.slice('ca:'.length);
        await this.chatHandler.handleConfirmCallback(ctx, shortId);
        return;
      }

      if (data.startsWith('ra:')) {
        const shortId = data.slice('ra:'.length);
        await this.chatHandler.handleRejectCallback(ctx, shortId);
        return;
      }

      // Category type picker callbacks
      if (data.startsWith('cat_e:')) {
        const name = data.slice('cat_e:'.length);
        await this.categoryHandler.handleTypeCallback(ctx, 'expense', name);
        return;
      }

      if (data.startsWith('cat_i:')) {
        const name = data.slice('cat_i:'.length);
        await this.categoryHandler.handleTypeCallback(ctx, 'income', name);
        return;
      }

      // Category delete callbacks
      if (data.startsWith('cat_d:')) {
        const categoryId = data.slice('cat_d:'.length);
        await this.categoryHandler.handleDeleteCallback(ctx, categoryId);
        return;
      }

      // Receipt add/cancel callbacks
      if (data.startsWith('receipt_add:')) {
        const receiptId = data.slice('receipt_add:'.length);
        await this.photoHandler.handleReceiptAddCallback(ctx, receiptId);
        return;
      }

      // Merge question after "Add expense" on a receipt with a matching expense (ABA-744).
      if (data.startsWith('receipt_merge:')) {
        await this.photoHandler.handleReceiptAddCallback(ctx, data.slice('receipt_merge:'.length), 'merge');
        return;
      }
      if (data.startsWith('bill_plan:')) {
        await this.photoHandler.handleBillPlanCallback(ctx, data.slice('bill_plan:'.length));
        return;
      }
      if (data.startsWith('bill_plan_new:')) {
        await this.photoHandler.handleBillPlanCallback(ctx, data.slice('bill_plan_new:'.length), true);
        return;
      }
      if (data.startsWith('receipt_bill:')) {
        await this.photoHandler.handleBillAttachCallback(ctx, data.slice('receipt_bill:'.length));
        return;
      }
      if (data.startsWith('receipt_keep:')) {
        await this.photoHandler.handleReceiptAddCallback(ctx, data.slice('receipt_keep:'.length), 'keep');
        return;
      }

      if (data.startsWith('receipt_items:')) {
        const receiptId = data.slice('receipt_items:'.length);
        await this.photoHandler.handleItemsCallback(ctx, receiptId);
        return;
      }

      if (data.startsWith('receipt_date:')) {
        const receiptId = data.slice('receipt_date:'.length);
        await this.photoHandler.handleDateCallback(ctx, receiptId);
        return;
      }

      // Duplicate-warning callbacks (ABA-603).
      if (data.startsWith('receipt_rescan:')) {
        await this.photoHandler.handleRescanCallback(ctx, data.slice('receipt_rescan:'.length));
        return;
      }

      if (data.startsWith('receipt_rescan_x:')) {
        await this.photoHandler.handleRescanCancelCallback(ctx, data.slice('receipt_rescan_x:'.length));
        return;
      }

      // Long receipt in several photos: "continuation or new receipt?".
      if (data.startsWith('receipt_part:')) {
        const [receiptId, tmpId] = data.slice('receipt_part:'.length).split(':');
        await this.photoHandler.handlePartCallback(ctx, receiptId, tmpId);
        return;
      }

      if (data.startsWith('receipt_new:')) {
        await this.photoHandler.handleNewReceiptCallback(ctx, data.slice('receipt_new:'.length));
        return;
      }

      // "Move to the account this shop usually goes to" after a save (ABA-948).
      if (data.startsWith('acct_move:')) {
        await this.accountMoveHandler?.handleCallback(ctx, data.slice('acct_move:'.length));
        return;
      }

      // "Add to fuel log" after a fuel receipt (ABA-830).
      if (data.startsWith('fuel_log:')) {
        await this.photoHandler.handleFuelLogCallback(ctx, data.slice('fuel_log:'.length));
        return;
      }
      if (data.startsWith('fuel_skip:')) {
        await this.photoHandler.handleFuelSkipCallback(ctx, data.slice('fuel_skip:'.length));
        return;
      }

      // A supplier's payment schedule sent to the bot.
      if (data.startsWith('plan_add:')) {
        await this.photoHandler.handlePlanAddCallback(ctx, data.slice('plan_add:'.length));
        return;
      }
      if (data.startsWith('plan_skip:')) {
        await this.photoHandler.handlePlanSkipCallback(ctx, data.slice('plan_skip:'.length));
        return;
      }

      if (data.startsWith('receipt_cancel:')) {
        const receiptId = data.slice('receipt_cancel:'.length);
        await this.photoHandler.handleReceiptCancelCallback(ctx, receiptId);
        return;
      }

      // Purchase request approve/reject callbacks
      if (data.startsWith('pr_approve:') || data.startsWith('pr_reject:')) {
        const colonIdx = data.indexOf(':');
        const action = data.substring(0, colonIdx);
        const requestId = data.substring(colonIdx + 1);
        await this.purchaseRequestHandler.handleCallback(ctx, action, requestId);
        return;
      }

      // /categorize Yes/Skip/Stop callbacks — payload is the step index the button was sent for
      if (data.startsWith('catz_y:')) {
        await this.categorizeHandler.handleYes(ctx, Number(data.slice('catz_y:'.length)));
        return;
      }
      if (data.startsWith('catz_n:')) {
        await this.categorizeHandler.handleNo(ctx, Number(data.slice('catz_n:'.length)));
        return;
      }
      if (data.startsWith('catz_s:')) {
        await this.categorizeHandler.handleStop(ctx, Number(data.slice('catz_s:'.length)));
        return;
      }
    });

    // Voice messages
    this.bot.on('voice', (ctx) => this.voiceHandler.handle(ctx));
    this.bot.on('audio', (ctx) => this.voiceHandler.handle(ctx));

    // Photos (receipt scanning)
    this.bot.on('photo', (ctx) => this.photoHandler.handlePhoto(ctx));

    // Documents (PDF receipts, image files)
    this.bot.on('document', (ctx) => this.photoHandler.handleDocument(ctx));

    // Free-form text messages (catch-all — must be registered last)
    this.bot.on('text', async (ctx) => {
      // Check if the user is correcting scanned receipt lines, then the date, then
      // typing an odometer for the fuel log. The three modes are mutually exclusive
      // (entering one clears the others), so the order only decides which check
      // runs first.
      if (await this.photoHandler.handleItemEditInput(ctx)) return;
      if (await this.photoHandler.handleFuelOdometerInput(ctx)) return;
      const handled = await this.photoHandler.handleDateInput(ctx);
      if (handled) return;
      return this.chatHandler.handleText(ctx);
    });
  }
}
