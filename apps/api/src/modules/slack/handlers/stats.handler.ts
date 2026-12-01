import { Injectable, Logger } from '@nestjs/common';
import { ChartDeliveryService } from '../../charts/chart-delivery.service';
import { PICKER_GROUPS, PICKER_PERIODS, PICKER_TYPES } from '../../charts/chart-sender.registry';
import type { ChartRequest } from '../../charts/chart-types';
import { logFireAndForget } from '../../../common/utils/fire-and-forget';
import { slackChartTarget } from '../charts/slack-target';
import { SlackClientService } from '../slack-client.service';
import { t } from '../helpers/i18n';
import { SlackUserState } from '../types';

/**
 * `stats` — a chart image followed by a type/period button picker. Open to every
 * role (read-only). DMs only: Slack DM channel ids start with `D`, and a channel
 * would show a user's finances to everyone in it. State travels in the action id
 * (`st_<typeIdx>_<periodIdx>`), so nothing is stored.
 */
@Injectable()
export class StatsHandler {
  private readonly logger = new Logger(StatsHandler.name);

  constructor(
    private readonly delivery: ChartDeliveryService,
    private readonly client: SlackClientService
  ) {}

  async handle(userState: SlackUserState): Promise<void> {
    await this.render(userState, { type: 'spending_period', period: 'this_month' });
  }

  /** `payload` is `<typeIdx>_<periodIdx>` (the part after `st_`). */
  async handleCallback(payload: string, userState: SlackUserState): Promise<void> {
    const [ti, pi] = payload.split('_');
    const type = PICKER_TYPES[Number(ti)]?.type;
    const period = PICKER_PERIODS[Number(pi)]?.period;
    if (!type || !period) {
      this.logger.warn(`Unknown st callback payload: ${payload}`);
      return;
    }
    await this.render(userState, { type, period });
  }

  /** `payload` is `<groupIdx>_<typeIdx>_<periodIdx>` (after `sg_`): posts a new picker for that group. */
  async handleGroupCallback(payload: string, userState: SlackUserState): Promise<void> {
    const [gi, ti, pi] = payload.split('_').map((x) => Number(x));
    const type = PICKER_TYPES[ti]?.type;
    const period = PICKER_PERIODS[pi]?.period;
    if (!PICKER_GROUPS[gi] || !type || !period) {
      this.logger.warn(`Unknown sg callback payload: ${payload}`);
      return;
    }
    const { userId, language, slackTeamId, channel } = userState;
    if (!channel.startsWith('D')) return;
    await this.delivery.deliverPicker(
      'slack',
      slackChartTarget(slackTeamId, channel),
      userId,
      { type, period },
      language,
      gi
    );
  }

  /**
   * `id` is the part after `cha_`: an ad-hoc chart's alternative button. The tapping user comes
   * from the Slack link; the account only from the stored redraw (checked against that user).
   * DMs only, like every chart.
   */
  async handleAltCallback(id: string, userState: SlackUserState): Promise<void> {
    const { userId, language, slackTeamId, channel } = userState;
    if (!channel.startsWith('D')) {
      await this.client
        .sendText(slackTeamId, channel, t('statsDmOnly', language))
        .catch(logFireAndForget(this.logger, 'StatsHandler.sendAltDmOnly'));
      return;
    }
    await this.delivery.deliverAlternative(
      'slack',
      slackChartTarget(slackTeamId, channel),
      id,
      userId,
      language
    );
  }

  private async render(userState: SlackUserState, req: ChartRequest): Promise<void> {
    const { userId, accountId, language, slackTeamId, channel } = userState;
    if (!channel.startsWith('D')) {
      await this.client
        .sendText(slackTeamId, channel, t('statsDmOnly', language))
        .catch(logFireAndForget(this.logger, 'StatsHandler.sendDmOnly'));
      return;
    }
    await this.delivery.deliver(
      'slack',
      slackChartTarget(slackTeamId, channel),
      userId,
      accountId,
      req,
      language
    );
  }
}
