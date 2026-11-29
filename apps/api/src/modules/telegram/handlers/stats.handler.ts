import { Injectable, Logger } from '@nestjs/common';
import { ChartDeliveryService } from '../../charts/chart-delivery.service';
import { PICKER_PERIODS, PICKER_TYPES } from '../../charts/chart-sender.registry';
import type { ChartRequest } from '../../charts/chart-types';
import { toTelegramKeyboard } from '../charts/telegram-keyboard';
import { BotContext } from '../types';
import { t } from '../helpers/i18n';
import { escapeHtml } from '../helpers/format-telegram';

const HTML = { parse_mode: 'HTML' as const };

/**
 * `/stats` — a chart image with an inline type/period picker. Open to every
 * role (read-only). State travels in the callback data (`st:<typeIdx>:<periodIdx>`),
 * so nothing is stored. The account is the bot link's current account.
 */
@Injectable()
export class StatsHandler {
  private readonly logger = new Logger(StatsHandler.name);

  constructor(private readonly delivery: ChartDeliveryService) {}

  async handle(ctx: BotContext): Promise<void> {
    if (!ctx.userState) {
      await ctx.reply(t('linkFirst', ctx.from?.language_code), HTML);
      return;
    }
    await this.render(ctx, { type: 'spending_period', period: 'this_month' }, false);
  }

  /** `payload` is `<typeIdx>:<periodIdx>` (the part after `st:`). */
  async handleCallback(ctx: BotContext, payload: string): Promise<void> {
    await ctx.answerCbQuery().catch(() => undefined);
    if (!ctx.userState) {
      await ctx.reply(t('linkFirst', ctx.from?.language_code), HTML);
      return;
    }
    const [ti, pi] = payload.split(':').map((x) => Number(x));
    const type = PICKER_TYPES[ti]?.type;
    const period = PICKER_PERIODS[pi]?.period;
    if (!type || !period) return;
    await this.render(ctx, { type, period }, true);
  }

  private async render(ctx: BotContext, req: ChartRequest, edit: boolean): Promise<void> {
    const { userId, accountId, language } = ctx.userState!;
    try {
      const prepared = await this.delivery.prepare(userId, accountId, req, language);
      if (!prepared.ok) {
        await ctx.reply(prepared.text, HTML);
        return;
      }
      const reply_markup = toTelegramKeyboard(prepared.buttons);

      if (edit) {
        try {
          await ctx.editMessageMedia(
            {
              type: 'photo',
              media: { source: prepared.png },
              caption: escapeHtml(prepared.caption),
              parse_mode: 'HTML',
            },
            { reply_markup }
          );
          return;
        } catch (err) {
          // Message too old / not modified / already deleted: send a fresh photo instead.
          this.logger.warn(
            `editMessageMedia failed, sending a new photo: ${err instanceof Error ? err.message : err}`
          );
        }
      }
      await ctx.replyWithPhoto(
        { source: prepared.png },
        { caption: escapeHtml(prepared.caption), parse_mode: 'HTML', reply_markup }
      );
    } catch (err) {
      this.logger.warn(`/stats failed: ${err instanceof Error ? err.message : err}`);
      await ctx.reply(t('chartRenderFailed', language), HTML);
    }
  }
}
