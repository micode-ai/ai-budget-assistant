import { resolveLiveBotAccount } from '../../common/bot-live-account';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';

import { CacheService } from '../../common/cache/cache.service';
import {
  generateLinkCode,
  normalizeLinkCode,
  linkAttemptAllowed,
  LINK_INVALID_CODE,
  LINK_TOO_MANY_ATTEMPTS,
} from '../../common/utils/bot-link-code';

@Injectable()
export class TelegramLinkService {
  private readonly logger = new Logger(TelegramLinkService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly cache: CacheService,
  ) {}

  async generateCode(userId: string, accountId: string): Promise<{ code: string; expiresAt: Date; botUsername: string }> {
    // Invalidate any existing unused codes for this user
    await this.prisma.telegramLinkCode.updateMany({
      where: { userId, usedAt: null },
      data: { usedAt: new Date() },
    });

    const code = generateLinkCode();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    await this.prisma.telegramLinkCode.create({
      data: { userId, accountId, code, expiresAt },
    });

    // Bot username is extracted from bot info at runtime; fallback to token-based hint
    const botUsername = this.config.get<string>('TELEGRAM_BOT_USERNAME') || '';

    return { code, expiresAt, botUsername };
  }

  async redeemCode(
    code: string,
    telegramUserId: string,
    telegramUsername?: string,
  ): Promise<{ success: boolean; error?: string }> {
    // Codes are matched across every user, so each attempt is counted before the lookup (ABA-808).
    if (!(await linkAttemptAllowed(this.cache, 'telegram', telegramUserId))) {
      return { success: false, error: LINK_TOO_MANY_ATTEMPTS };
    }
    const linkCode = await this.prisma.telegramLinkCode.findFirst({
      where: {
        code: normalizeLinkCode(code),
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
    });

    if (!linkCode) {
      return { success: false, error: LINK_INVALID_CODE };
    }

    // Mark code as used
    // Claim it only if still unused: two redemptions racing on one code must not both link.
    const claimed = await this.prisma.telegramLinkCode.updateMany({
      where: { id: linkCode.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (claimed.count === 0) {
      return { success: false, error: LINK_INVALID_CODE };
    }

    // Upsert telegram link (one per telegram user, one per app user)
    await this.prisma.telegramLink.upsert({
      where: { telegramUserId },
      create: {
        telegramUserId,
        telegramUsername: telegramUsername || null,
        userId: linkCode.userId,
        defaultAccountId: linkCode.accountId,
        isActive: true,
      },
      update: {
        telegramUsername: telegramUsername || null,
        userId: linkCode.userId,
        defaultAccountId: linkCode.accountId,
        isActive: true,
        conversationId: null,
      },
    });

    // Also remove any old link for this userId (different telegram account)
    await this.prisma.telegramLink.deleteMany({
      where: {
        userId: linkCode.userId,
        telegramUserId: { not: telegramUserId },
      },
    });

    this.logger.log(`Telegram user ${telegramUserId} linked to app user ${linkCode.userId}`);
    return { success: true };
  }

  async getLink(telegramUserId: string) {
    const link = await this.prisma.telegramLink.findUnique({
      where: { telegramUserId, isActive: true },
      include: {
        user: { select: { id: true, name: true, currencyCode: true, language: true } },
        account: { select: { id: true, name: true, currencyCode: true } },
      },
    });
    if (!link) return null;

    // An archived account takes no bot writes: move the chat to a live one and remember it.
    const live = await resolveLiveBotAccount(this.prisma, link.userId, link.defaultAccountId);
    if (live) {
      await this.updateDefaultAccount(telegramUserId, live.id);
      Object.assign(link, { defaultAccountId: live.id, account: live, conversationId: null });
    }

    const membership = await this.prisma.accountMember.findUnique({
      where: { accountId_userId: { accountId: link.defaultAccountId, userId: link.userId } },
      select: { role: true, account: { select: { archivedAt: true } } },
    });
    // More than one account: every write shows which one it goes to (ABA-812).
    const accountCount = await this.prisma.accountMember.count({ where: { userId: link.userId } });
    return {
      ...link,
      // Still on an archived account means there was nowhere else to go: the bot only reads.
      accountRole: (membership?.account?.archivedAt ? 'viewer' : (membership?.role ?? 'owner')) as 'owner' | 'editor' | 'viewer',
      multiAccount: accountCount > 1,
    };
  }

  async getLinkByUserId(userId: string) {
    return this.prisma.telegramLink.findUnique({
      where: { userId, isActive: true },
    });
  }

  async unlinkByTelegramId(telegramUserId: string): Promise<boolean> {
    const link = await this.prisma.telegramLink.findUnique({ where: { telegramUserId } });
    if (!link) return false;

    await this.prisma.telegramLink.update({
      where: { telegramUserId },
      data: { isActive: false },
    });
    return true;
  }

  async unlinkByUserId(userId: string): Promise<boolean> {
    const link = await this.prisma.telegramLink.findUnique({ where: { userId } });
    if (!link) return false;

    await this.prisma.telegramLink.update({
      where: { userId },
      data: { isActive: false },
    });
    return true;
  }

  async updateDefaultAccount(telegramUserId: string, accountId: string): Promise<void> {
    await this.prisma.telegramLink.update({
      where: { telegramUserId },
      data: { defaultAccountId: accountId, conversationId: null },
    });
  }

  async updateConversationId(telegramUserId: string, conversationId: string): Promise<void> {
    await this.prisma.telegramLink.update({
      where: { telegramUserId },
      data: { conversationId },
    });
  }

  async resetConversation(telegramUserId: string): Promise<void> {
    await this.prisma.telegramLink.update({
      where: { telegramUserId },
      data: { conversationId: null },
    });
  }
}
