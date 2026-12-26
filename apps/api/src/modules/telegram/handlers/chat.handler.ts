import { LIVE_ACCOUNT } from '../../../common/utils/account-state';
import { Injectable, Logger, ForbiddenException, Optional } from '@nestjs/common';
import { Markup } from 'telegraf';
import { randomUUID } from 'crypto';
import { ChatService } from '../../ai/services/chat.service';
import { PrismaService } from '../../../database/prisma.service';
import { TelegramLinkService } from '../telegram-link.service';
import { UsageTrackingService } from '../../subscriptions/usage-tracking.service';
import { CacheService } from '../../../common/cache/cache.service';
import { BotContext } from '../types';
import { escapeHtml, markdownToTelegramHtml } from '../helpers/format-telegram';
import { accountFooter, resolveAccountFromMessage, AccountInfo } from '../../../common/utils/bot-account';
import { t } from '../helpers/i18n';
import { ChartDeliveryService } from '../../charts/chart-delivery.service';
import type { ChatAttachment } from '@budget/shared-types';
import { ReceiptAttachmentService } from '../../ai/services/receipt-attachment.service';

import { AccountMoveHandler } from './account-move.handler';
import { confirmedExpense } from '../../../common/bot-account-move';

interface PendingActionData {
  conversationId: string;
  actionId: string;
  /**
   * The account the proposal was made in (ABA-812) — the linked one, or one the
   * message named. Confirm and reject use it, never the account linked at
   * confirm time: the conversation lives in this account, and it is the one
   * the confirmation message showed.
   */
  accountId?: string;
  accountName?: string;
}

// Pending confirmation data lives in Redis (like the WhatsApp bot's `wa:pa:*`
// keys), not a module-level Map — an in-memory Map is wiped on every deploy
// restart, silently orphaning any user mid-confirmation.
const PENDING_ACTION_TTL_SEC = 1800;
const pendingActionKey = (shortId: string) => `telegram:pa:${shortId}`;

@Injectable()
export class ChatHandler {
  private readonly logger = new Logger(ChatHandler.name);

  constructor(
    private readonly chatService: ChatService,
    private readonly linkService: TelegramLinkService,
    private readonly prisma: PrismaService,
    private readonly subscriptionsService: UsageTrackingService,
    private readonly cache: CacheService,
    private readonly chartDelivery: ChartDeliveryService,
    private readonly receiptAttachments: ReceiptAttachmentService,
    @Optional() private readonly accountMove?: AccountMoveHandler,
  ) {}

  async handleText(ctx: BotContext): Promise<void> {
    try {
      if (!ctx.userState) {
        await ctx.reply(t('linkFirst', ctx.from?.language_code), { parse_mode: 'HTML' });
        return;
      }

      const text = (ctx.message && 'text' in ctx.message) ? ctx.message.text : '';
      if (!text) return;

      await ctx.sendChatAction('typing');

      await this.processMessage(ctx, text);
    } catch (error) {
      this.logger.error(`Error in chat handler: ${error}`);
      await ctx.reply(t('somethingWrong', ctx.userState?.language));
    }
  }

  async processMessage(ctx: BotContext, messageText: string): Promise<void> {
    const { userId, accountId, conversationId, telegramUserId } = ctx.userState!;

    // Resolve account from message text (e.g., "в счёте Family")
    let effectiveAccountId = accountId;
    let effectiveAccountName: string | null = null;
    let fromMessage = false;
    let footerName = ctx.userState!.accountName ?? '';

    const memberships = await this.prisma.accountMember.findMany({
      where: { userId, account: LIVE_ACCOUNT },
      include: { account: { select: { id: true, name: true, currencyCode: true } } },
    });

    if (memberships.length > 1) {
      const accounts: AccountInfo[] = memberships.map((m) => ({
        id: m.account.id,
        name: m.account.name,
        currencyCode: m.account.currencyCode,
      }));
      const resolved = resolveAccountFromMessage(messageText, accounts, accountId);
      effectiveAccountId = resolved.resolvedAccountId;
      effectiveAccountName = resolved.resolvedAccountName;
      fromMessage = resolved.wasOverridden;
      footerName = accounts.find((a) => a.id === effectiveAccountId)?.name ?? footerName;
    }
    const footer = accountFooter(
      t,
      ctx.userState?.language,
      { name: footerName, multiAccount: memberships.length > 1, fromMessage },
      escapeHtml,
    );

    // Track AI usage (1.0 for chat)
    try {
      await this.subscriptionsService.trackAiUsage(userId, 'chat', 1.0, effectiveAccountId);
    } catch (e) {
      if (e instanceof ForbiddenException) {
        await ctx.reply(t('aiLimitReached', ctx.userState?.language));
        return;
      }
      throw e;
    }

    const response = await this.chatService.chat(
      userId,
      messageText,
      conversationId || undefined,
      effectiveAccountId,
      effectiveAccountName,
      undefined,
      undefined,
      undefined,
      undefined,
      { supportsChartAttachments: true },
    ) as { message: string; conversationId: string; pendingAction?: { id: string; displaySummary: string }; actionResult?: unknown; attachment?: ChatAttachment };

    // Persist conversation ID for continuity
    if (response.conversationId && response.conversationId !== conversationId) {
      await this.linkService.updateConversationId(telegramUserId, response.conversationId);
    }

    // Handle pending action (write action needing confirmation)
    if (response.pendingAction) {
      const { id: actionId } = response.pendingAction;

      // Use short ID to stay under Telegram's 64-byte callback_data limit
      const shortId = randomUUID().slice(0, 8);
      await this.cache.set<PendingActionData>(
        pendingActionKey(shortId),
        { conversationId: response.conversationId, actionId, accountId: effectiveAccountId, accountName: footerName },
        PENDING_ACTION_TTL_SEC,
      );

      const callbackConfirm = `ca:${shortId}`;
      const callbackReject = `ra:${shortId}`;

      const messageHtml = markdownToTelegramHtml(response.message) + footer;

      await ctx.reply(
        messageHtml,
        {
          parse_mode: 'HTML',
          ...Markup.inlineKeyboard([
            Markup.button.callback(t('confirm', ctx.userState?.language), callbackConfirm),
            Markup.button.callback(t('cancel', ctx.userState?.language), callbackReject),
          ]),
        },
      );
      return;
    }

    // Handle action result (read action executed immediately) or plain text
    const messageHtml = markdownToTelegramHtml(response.message);
    await ctx.reply(messageHtml, { parse_mode: 'HTML' });

    // A show_chart reply: the image follows the text (never alongside a confirmation card).
    if (response.attachment?.kind === 'chart') {
      await this.chartDelivery.deliver(
        'telegram',
        String(ctx.chat?.id ?? telegramUserId),
        userId,
        effectiveAccountId,
        response.attachment.request,
        ctx.userState!.language,
      );
    } else if (response.attachment?.kind === 'adhoc_chart') {
      await this.chartDelivery.deliverAdhoc(
        'telegram',
        String(ctx.chat?.id ?? telegramUserId),
        userId,
        effectiveAccountId,
        response.attachment.spec,
        ctx.userState!.language,
      );
    } else if (response.attachment?.kind === 'receipt') {
      await this.sendReceipt(ctx, effectiveAccountId, response.attachment.expenseId);
    }
  }

  /** show_receipt: photos as one album (a single photo on its own), PDF/webp parts as documents. */
  private async sendReceipt(ctx: BotContext, accountId: string, expenseId: string): Promise<void> {
    const lang = ctx.userState?.language;
    try {
      const files = await this.receiptAttachments.loadFiles(accountId, expenseId);
      if (files.length === 0) {
        await ctx.reply(t('receiptNotAvailable', lang));
        return;
      }
      const photos = files.filter((f) => f.isPhoto);
      if (photos.length === 1) {
        await ctx.replyWithPhoto({ source: photos[0].buffer, filename: photos[0].filename });
      } else if (photos.length > 1) {
        await ctx.replyWithMediaGroup(
          photos.map((p) => ({ type: 'photo' as const, media: { source: p.buffer, filename: p.filename } })),
        );
      }
      for (const doc of files.filter((f) => !f.isPhoto)) {
        await ctx.replyWithDocument({ source: doc.buffer, filename: doc.filename });
      }
    } catch (error) {
      this.logger.warn(`ChatHandler.sendReceipt failed: ${error instanceof Error ? error.message : error}`);
      await ctx.reply(t('receiptNotAvailable', lang));
    }
  }

  async handleConfirmCallback(ctx: BotContext, shortId: string): Promise<void> {
    try {
      if (!ctx.userState) {
        await ctx.answerCbQuery('Session expired. Please send a new message.');
        return;
      }

      const actionData = await this.cache.get<PendingActionData>(pendingActionKey(shortId));
      if (!actionData) {
        await ctx.answerCbQuery('Action expired. Please send a new message.');
        return;
      }

      await ctx.answerCbQuery('Processing...');

      try {
        await this.subscriptionsService.trackAiUsage(
          ctx.userState.userId,
          'chat',
          0.5,
          actionData.accountId ?? ctx.userState.accountId,
        );
      } catch (e) {
        if (e instanceof ForbiddenException) {
          await ctx.answerCbQuery('AI request limit reached.');
          return;
        }
        throw e;
      }

      const result = await this.chatService.confirmAction(
        ctx.userState.userId,
        actionData.conversationId,
        actionData.actionId,
        actionData.accountId ?? ctx.userState.accountId,
      );

      await this.cache.del(pendingActionKey(shortId));

      const html =
        markdownToTelegramHtml(result.message) +
        accountFooter(
          t,
          ctx.userState.language,
          { name: actionData.accountName ?? '', multiAccount: !!ctx.userState.multiAccount },
          escapeHtml,
        );
      await ctx.editMessageText(html, { parse_mode: 'HTML' });

      // A confirmed expense in the ACTIVE account may belong elsewhere (ABA-948); one the message
      // named an account for was put there on purpose, so it is not second-guessed.
      const created = confirmedExpense(result.actionResult);
      if (created && (!actionData.accountId || actionData.accountId === ctx.userState.accountId)) {
        await this.accountMove?.offer(
          ctx,
          { userId: ctx.userState.userId, accountId: ctx.userState.accountId, expenseId: created.id, description: created.description },
          ctx.userState.language,
        );
      }
    } catch (error) {
      this.logger.error(`Error confirming action: ${error}`);
      await ctx.answerCbQuery('Failed to confirm. Please try again.');
    }
  }

  async handleRejectCallback(ctx: BotContext, shortId: string): Promise<void> {
    try {
      if (!ctx.userState) {
        await ctx.answerCbQuery('Session expired.');
        return;
      }

      const actionData = await this.cache.get<PendingActionData>(pendingActionKey(shortId));
      if (!actionData) {
        await ctx.answerCbQuery('Action expired.');
        return;
      }

      await ctx.answerCbQuery('Cancelled.');

      const result = await this.chatService.rejectAction(
        ctx.userState.userId,
        actionData.conversationId,
        actionData.actionId,
        undefined,
        actionData.accountId ?? ctx.userState.accountId,
      );

      await this.cache.del(pendingActionKey(shortId));

      const html = markdownToTelegramHtml(result.message);
      await ctx.editMessageText(html, { parse_mode: 'HTML' });
    } catch (error) {
      this.logger.error(`Error rejecting action: ${error}`);
      await ctx.answerCbQuery('Failed to cancel.');
    }
  }
}
