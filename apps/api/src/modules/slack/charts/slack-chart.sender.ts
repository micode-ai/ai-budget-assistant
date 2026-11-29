import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import {
  ChartChannel,
  ChartPickerButton,
  ChartSender,
  ChartSenderRegistry,
} from '../../charts/chart-sender.registry';
import { SlackClientService } from '../slack-client.service';
import { t } from '../helpers/i18n';

/** Picker button ids are `<typeIdx>:<periodIdx>`; Slack action ids use `st_<typeIdx>_<periodIdx>`. */
export function slackPickerId(buttonId: string): string {
  return `st_${buttonId.replace(':', '_')}`;
}

/**
 * Slack `ChartSender`. The `ChartSender` target is a single string, but a Slack
 * post needs the workspace too, so the target is `<teamId>:<channelId>`
 * (neither id contains a colon). The PNG is uploaded with the caption as the
 * initial comment, then the picker follows as one message with two rows of
 * buttons; a tap sends a fresh chart (an upload cannot be edited in place).
 * `lang` is an optional extra argument used only for the picker title.
 */
@Injectable()
export class SlackChartSender implements ChartSender, OnModuleInit {
  readonly channel: ChartChannel = 'slack';
  private readonly logger = new Logger(SlackChartSender.name);

  constructor(
    private readonly registry: ChartSenderRegistry,
    private readonly client: SlackClientService
  ) {}

  onModuleInit(): void {
    this.registry.register(this);
  }

  async sendChart(
    target: string,
    png: Buffer,
    caption: string,
    buttons: ChartPickerButton[][],
    lang?: string
  ): Promise<void> {
    const { teamId, channelId } = SlackChartSender.parseTarget(target);
    await this.client.uploadFile(teamId, channelId, png, 'chart.png', caption);
    // The image is already delivered: a failed picker must not read as a failed chart.
    try {
      await this.client.sendButtons(
        teamId,
        channelId,
        t('chartsTitle', lang),
        buttons.map((row) => row.map((b) => ({ id: slackPickerId(b.id), title: b.label })))
      );
    } catch (err) {
      this.logger.warn(
        `stats picker failed after the image was sent: ${err instanceof Error ? err.message : err}`
      );
    }
  }

  async sendText(target: string, text: string): Promise<void> {
    const { teamId, channelId } = SlackChartSender.parseTarget(target);
    await this.client.sendText(teamId, channelId, text);
  }

  static target(teamId: string, channelId: string): string {
    return `${teamId}:${channelId}`;
  }

  private static parseTarget(target: string): { teamId: string; channelId: string } {
    const i = target.indexOf(':');
    return { teamId: target.slice(0, i), channelId: target.slice(i + 1) };
  }
}
