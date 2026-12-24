import { Injectable, Logger, Optional } from '@nestjs/common';
import { Markup } from 'telegraf';
import { BotAccountMoveService, buildAccountMoveText, accountMoveParams, type AccountMoveRequest } from '../../../common/bot-account-move';
import { BotContext } from '../types';
import { escapeHtml } from '../helpers/format-telegram';
import { t } from '../helpers/i18n';

/**
 * "This shop usually goes to another account — move it?" under a saved expense (ABA-948,
 * common/bot-account-move.ts). Called after /expense, a confirmed chat expense and a saved receipt.
 */
@Injectable()
export class AccountMoveHandler {
  private readonly logger = new Logger(AccountMoveHandler.name);

  constructor(@Optional() private readonly moves?: BotAccountMoveService) {}

  /** Sends the offer when the rule matches; never throws — the expense is already saved. */
  async offer(ctx: BotContext, req: AccountMoveRequest, lang: string | undefined): Promise<void> {
    if (!this.moves) return;
    try {
      const created = await this.moves.createOffer('telegram', req);
      if (!created) return;
      await ctx.reply(buildAccountMoveText(created.offer, t, lang, escapeHtml), {
        parse_mode: 'HTML',
        ...Markup.inlineKeyboard([[Markup.button.callback(t('accountMoveButton', lang), `acct_move:${created.offerId}`)]]),
      });
    } catch (e) {
      this.logger.warn(`account-move offer failed: ${e}`);
    }
  }

  async handleCallback(ctx: BotContext, offerId: string): Promise<void> {
    try {
      await ctx.answerCbQuery();
    } catch {
      // An expired callback query must not stop the move.
    }
    if (!this.moves || !ctx.userState) return;
    const lang = ctx.userState.language;
    const r = await this.moves.move('telegram', offerId, ctx.userState.userId);
    if (r.status === 'not_owner') return;
    const edit = (text: string) =>
      ctx.editMessageText(text, { parse_mode: 'HTML' }).catch(() => ctx.reply(text, { parse_mode: 'HTML' }));
    if (r.status === 'moved') await edit(t('accountMoveDone', lang, accountMoveParams(r.offer, escapeHtml)));
    else if (r.status === 'already') await edit(t('accountMoveAlready', lang, accountMoveParams(r.offer, escapeHtml)));
    else if (r.status === 'expired') await edit(t('accountMoveExpired', lang));
    else if (r.status === 'viewer') await ctx.reply(t('viewerRestricted', lang));
    else await ctx.reply(t('accountMoveFailed', lang));
  }
}
