import { Injectable, Logger } from '@nestjs/common';
import { ChartDigestLimitError, ChartDigestService } from '../../chart-digest/chart-digest.service';
import { parseChartDigestArgs } from '../../chart-digest/chart-digest-command.util';
import { createBotT, sharedMessages } from '../../../common/bot-i18n/shared-messages';
import { BotContext } from '../types';
import { t as tgT } from '../helpers/i18n';

const t = createBotT(sharedMessages, { markup: 'html' });
const HTML = { parse_mode: 'HTML' as const };

/**
 * `/chartdigest` — schedule a chart to arrive in this chat. No args or `list` lists the
 * user's schedules, `remove <n>` deletes the n-th of that list, `<chart> <weekly|monthly>` creates one.
 * Open to every role (it writes no account data, only the user's own schedule).
 */
@Injectable()
export class ChartDigestHandler {
  private readonly logger = new Logger(ChartDigestHandler.name);

  constructor(private readonly service: ChartDigestService) {}

  async handle(ctx: BotContext): Promise<void> {
    try {
      const lang = ctx.userState?.language;
      if (!ctx.userState) {
        await ctx.reply(tgT('linkFirst', ctx.from?.language_code), HTML);
        return;
      }
      const text = ctx.message && 'text' in ctx.message ? ctx.message.text : '';
      const args = text.split(/\s+/).slice(1).join(' ').trim();
      const { userId, accountId } = ctx.userState;

      if (args === '' || args.toLowerCase() === 'list') {
        const rows = await this.service.list(userId);
        if (rows.length === 0) {
          await ctx.reply(`${t('chartDigestEmpty', lang)}\n\n${t('chartDigestUsage', lang)}`, HTML);
          return;
        }
        const lines = rows.map((r, i) => `${i + 1}. ${r.chartType} · ${r.cadence} · ${r.channel}`);
        await ctx.reply(`${lines.join('\n')}\n\n${t('chartDigestUsage', lang)}`, HTML);
        return;
      }

      const removeMatch = /^remove\s+(\d+)$/i.exec(args);
      if (removeMatch) {
        const rows = await this.service.list(userId);
        const row = rows[Number(removeMatch[1]) - 1];
        if (!row || !(await this.service.remove(userId, row.id))) {
          await ctx.reply(t('chartDigestUsage', lang), HTML);
          return;
        }
        await ctx.reply(t('chartDigestRemoved', lang), HTML);
        return;
      }

      const parsed = parseChartDigestArgs(args);
      if (!parsed) {
        await ctx.reply(t('chartDigestUsage', lang), HTML);
        return;
      }
      try {
        await this.service.create(userId, accountId, {
          ...parsed,
          channel: 'telegram',
          target: String(ctx.chat?.id ?? ctx.from?.id),
        });
      } catch (err) {
        if (err instanceof ChartDigestLimitError) {
          await ctx.reply(t('chartDigestLimit', lang), HTML);
          return;
        }
        throw err;
      }
      await ctx.reply(t('chartDigestSet', lang, { cadence: parsed.cadence }), HTML);
    } catch (error) {
      this.logger.warn(`Error in /chartdigest: ${error}`);
      await ctx.reply(t('somethingWrong', ctx.userState?.language));
    }
  }
}
