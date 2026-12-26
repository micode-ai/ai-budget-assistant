import { LIVE_ACCOUNT } from '../../../common/utils/account-state';
import { Inject, Injectable, Logger, ForbiddenException, Optional } from '@nestjs/common';
import { confirmedExpense } from '../../../common/bot-account-move';
import { AccountMoveHandler } from './account-move.handler';
import Redis from 'ioredis';
import { randomUUID } from 'crypto';
import { ChatService } from '../../ai/services/chat.service';
import { SlackLinkService } from '../slack-link.service';
import { PrismaService } from '../../../database/prisma.service';
import { UsageTrackingService } from '../../subscriptions/usage-tracking.service';
import { SlackClientService } from '../slack-client.service';
import { markdownToSlack } from '../helpers/format-slack';
import { accountFooter, resolveAccountFromMessage, AccountInfo } from '../../../common/utils/bot-account';
import { t } from '../helpers/i18n';
import { ChartDeliveryService } from '../../charts/chart-delivery.service';
import type { ChatAttachment } from '@budget/shared-types';
import { ReceiptAttachmentService } from '../../ai/services/receipt-attachment.service';
import { SlackUserState, SLACK_REDIS } from '../types';

@Injectable()
export class ChatHandler {
  private readonly logger = new Logger(ChatHandler.name);

  constructor(
    private readonly chatService: ChatService,
    private readonly linkService: SlackLinkService,
    private readonly prisma: PrismaService,
    private readonly subscriptionsService: UsageTrackingService,
    private readonly slackClient: SlackClientService,
    @Inject(SLACK_REDIS) private readonly redis: Redis,
    private readonly chartDelivery: ChartDeliveryService,
    private readonly receiptAttachments: ReceiptAttachmentService,
    @Optional() private readonly accountMove?: AccountMoveHandler,
  ) {}

  async handleText(text: string, userState: SlackUserState, placeholderTs?: string): Promise<void> {
    let ts = placeholderTs;
    try {
      const { userId, accountId, conversationId, channel, language } = userState;
      const teamId = userState.slackTeamId;

      // Resolve effective account from message text (e.g., "в счёте Family")
      let effectiveAccountId = accountId;
      let effectiveAccountName: string | null = null;
      let fromMessage = false;
      let footerName = userState.accountName ?? '';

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
        const resolved = resolveAccountFromMessage(text, accounts, accountId);
        effectiveAccountId = resolved.resolvedAccountId;
        effectiveAccountName = resolved.resolvedAccountName;
        fromMessage = resolved.wasOverridden;
        footerName = accounts.find((a) => a.id === effectiveAccountId)?.name ?? footerName;
      }
      // Which account a write goes to, shown before it is confirmed (ABA-812).
      const footer = accountFooter(t, language, { name: footerName, multiAccount: memberships.length > 1, fromMessage });

      // Post placeholder if caller did not already post one
      if (!ts) {
        ts = await this.slackClient.postPlaceholder(teamId, channel, t('thinking', language));
      }

      // Track AI usage (1.0 for chat)
      try {
        await this.subscriptionsService.trackAiUsage(userId, 'chat', 1.0, effectiveAccountId);
      } catch (e) {
        if (e instanceof ForbiddenException) {
          await this.slackClient.replyText(teamId, channel, ts, t('aiLimitReached', language));
          return;
        }
        throw e;
      }

      const response = (await this.chatService.chat(
        userId,
        text,
        conversationId || undefined,
        effectiveAccountId,
        effectiveAccountName,
        undefined,
        undefined,
        undefined,
        undefined,
        { supportsChartAttachments: true },
      )) as {
        message: string;
        conversationId: string;
        pendingAction?: { id: string; displaySummary: string };
        actionResult?: unknown;
        attachment?: ChatAttachment;
      };

      // Persist conversation ID for continuity
      if (response.conversationId && response.conversationId !== conversationId) {
        await this.linkService.updateConversationId(userState.slackUserId, response.conversationId);
      }

      // Handle pending action (write action needing confirmation)
      if (response.pendingAction) {
        const { id: actionId } = response.pendingAction;
        const shortId = randomUUID().slice(0, 8);
        await this.redis.set(
          `slack:pa:${shortId}`,
          // The proposal's account travels with it: confirm writes there, not to
          // whatever account is linked by the time the button is pressed (ABA-812).
          JSON.stringify({ conversationId: response.conversationId, actionId, accountId: effectiveAccountId, accountName: footerName }),
          'EX',
          1800,
        );
        await this.slackClient.replyButtons(teamId, channel, ts, markdownToSlack(response.message) + footer, [
          { id: `ca:${shortId}`, title: t('confirm', language) },
          { id: `ra:${shortId}`, title: t('cancel', language) },
        ]);
        return;
      }

      // Plain text or read action result
      await this.slackClient.replyText(teamId, channel, ts, markdownToSlack(response.message));

      if (response.attachment?.kind === 'chart') {
        await this.chartDelivery.deliver('slack', `${teamId}:${channel}`, userId, effectiveAccountId, response.attachment.request, language);
      } else if (response.attachment?.kind === 'adhoc_chart') {
        await this.chartDelivery.deliverAdhoc('slack', `${teamId}:${channel}`, userId, effectiveAccountId, response.attachment.spec, language);
      } else if (response.attachment?.kind === 'receipt') {
        await this.sendReceipt(teamId, channel, ts, effectiveAccountId, response.attachment.expenseId, language);
      }
    } catch (error) {
      this.logger.error(`Error in ChatHandler.handleText: ${error}`);
      await this.slackClient.replyText(
        userState.slackTeamId,
        userState.channel,
        ts,
        t('somethingWrong', userState.language),
      );
    }
  }

  async handleConfirmCallback(shortId: string, userState: SlackUserState): Promise<void> {
    try {
      const { channel, language, userId, accountId } = userState;
      const teamId = userState.slackTeamId;

      const raw = await this.redis.get(`slack:pa:${shortId}`);
      if (!raw) {
        await this.slackClient.sendText(
          teamId,
          channel,
          `${t('cancelled', language)} Action expired.`,
        );
        return;
      }

      const pending = JSON.parse(raw) as {
        conversationId: string;
        actionId: string;
        accountId?: string;
        accountName?: string;
      };
      const { conversationId, actionId } = pending;
      const targetAccountId = pending.accountId ?? accountId;

      // Track AI usage for confirmation (0.5)
      try {
        await this.subscriptionsService.trackAiUsage(userId, 'chat', 0.5, targetAccountId);
      } catch (e) {
        if (e instanceof ForbiddenException) {
          await this.slackClient.sendText(teamId, channel, t('aiLimitReached', language));
          return;
        }
        throw e;
      }

      const result = await this.chatService.confirmAction(
        userId,
        conversationId,
        actionId,
        targetAccountId,
      );

      await this.redis.del(`slack:pa:${shortId}`);

      await this.slackClient.sendText(
        teamId,
        channel,
        markdownToSlack(result.message) +
          accountFooter(t, language, { name: pending.accountName ?? '', multiAccount: !!userState.multiAccount }),
      );

      // A confirmed expense in the ACTIVE account may belong elsewhere (ABA-948); one the message
      // named an account for was put there on purpose, so it is not second-guessed.
      const created = confirmedExpense(result.actionResult);
      if (created && (!pending.accountId || pending.accountId === accountId)) {
        await this.accountMove?.offer(
          { userId, accountId, expenseId: created.id, description: created.description },
          userState,
        );
      }
    } catch (error) {
      this.logger.error(`Error in ChatHandler.handleConfirmCallback: ${error}`);
      await this.slackClient.sendText(
        userState.slackTeamId,
        userState.channel,
        t('somethingWrong', userState.language),
      );
    }
  }

  async handleRejectCallback(shortId: string, userState: SlackUserState): Promise<void> {
    try {
      const { channel, language, userId, accountId } = userState;
      const teamId = userState.slackTeamId;

      const raw = await this.redis.get(`slack:pa:${shortId}`);
      if (!raw) {
        await this.slackClient.sendText(
          teamId,
          channel,
          `${t('cancelled', language)} Action expired.`,
        );
        return;
      }

      const { conversationId, actionId, accountId: pendingAccountId } = JSON.parse(raw) as {
        conversationId: string;
        actionId: string;
        accountId?: string;
      };

      const result = await this.chatService.rejectAction(
        userId,
        conversationId,
        actionId,
        undefined,
        pendingAccountId ?? accountId,
      );

      await this.redis.del(`slack:pa:${shortId}`);

      await this.slackClient.sendText(teamId, channel, markdownToSlack(result.message));
    } catch (error) {
      this.logger.error(`Error in ChatHandler.handleRejectCallback: ${error}`);
      await this.slackClient.sendText(
        userState.slackTeamId,
        userState.channel,
        t('somethingWrong', userState.language),
      );
    }
  }

  /** show_receipt: every part uploaded as a file into the DM (Slack previews images inline). */
  private async sendReceipt(
    teamId: string,
    channel: string,
    ts: string | undefined,
    accountId: string,
    expenseId: string,
    language: string,
  ): Promise<void> {
    try {
      const files = await this.receiptAttachments.loadFiles(accountId, expenseId);
      if (files.length === 0) {
        await this.slackClient.replyText(teamId, channel, ts, t('receiptNotAvailable', language));
        return;
      }
      for (const f of files) {
        await this.slackClient.uploadFile(teamId, channel, f.buffer, f.filename, '');
      }
    } catch (error) {
      this.logger.warn(`ChatHandler.sendReceipt failed: ${error instanceof Error ? error.message : error}`);
      await this.slackClient.replyText(teamId, channel, ts, t('receiptNotAvailable', language));
    }
  }
}
