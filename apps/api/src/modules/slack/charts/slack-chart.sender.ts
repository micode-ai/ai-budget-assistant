import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import {
  ChartChannel,
  ChartPickerButton,
  ChartSender,
  ChartSenderRegistry,
  fitButtonLabel,
  isAltButton,
  isGroupButtonId,
} from '../../charts/chart-sender.registry';
import { SlackClientService } from '../slack-client.service';
import { t } from '../helpers/i18n';
import { slackChartTarget } from './slack-target';

/** Slack caps a button's text at 75 characters. */
const SLACK_BUTTON_TEXT_MAX = 75;

/**
 * Picker button ids are `<typeIdx>:<periodIdx>` (or `g<groupIdx>:<typeIdx>:<periodIdx>`);
 * Slack action ids use `st_<typeIdx>_<periodIdx>` / `sg_<groupIdx>_<typeIdx>_<periodIdx>`.
 */
export function slackPickerId(buttonId: string): string {
  if (isGroupButtonId(buttonId)) return `sg_${buttonId.slice(1).replace(/:/g, '_')}`;
  return `st_${buttonId.replace(/:/g, '_')}`;
}

/** A button's Slack action id: the picker ids above, or `cha_<id>` for an ad-hoc chart's alternative. */
export function slackButtonId(b: ChartPickerButton): string {
  return isAltButton(b) ? `cha_${b.id}` : slackPickerId(b.id);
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
    // Alternative buttons only in a DM (a channel id starting with `D`): in a shared channel the
    // button would be offered to every member, not only the user who asked.
    const alts = channelId.startsWith('D') ? buttons.flat().filter(isAltButton) : [];
    const picker = buttons
      .map((row) => row.filter((b) => !isAltButton(b)))
      .filter((row) => row.length > 0);
    // The image is already delivered: a failed picker must not read as a failed chart.
    // An ad-hoc chart has no picker: skip the (empty) buttons block.
    if (picker.length > 0) {
      try {
        await this.postPicker(teamId, channelId, picker, lang);
      } catch (err) {
        this.logger.warn(
          `stats picker failed after the image was sent: ${err instanceof Error ? err.message : err}`
        );
      }
    }
    if (alts.length > 0) {
      try {
        // No "Charts" heading: the full labels are the body, one button row each.
        await this.client.sendButtons(
          teamId,
          channelId,
          alts.map((b) => b.label).join('\n'),
          alts.map((b) => [{ id: slackButtonId(b), title: fitButtonLabel(b.label, SLACK_BUTTON_TEXT_MAX) }])
        );
      } catch (err) {
        this.logger.warn(
          `adhoc alternative buttons failed after the image was sent: ${err instanceof Error ? err.message : err}`
        );
      }
    }
  }

  /** A group switch posts a new picker message (Slack cannot re-draw an uploaded chart's buttons). */
  async sendPicker(target: string, buttons: ChartPickerButton[][], lang?: string): Promise<void> {
    const { teamId, channelId } = SlackChartSender.parseTarget(target);
    await this.postPicker(teamId, channelId, buttons, lang);
  }

  private async postPicker(
    teamId: string,
    channelId: string,
    buttons: ChartPickerButton[][],
    lang?: string
  ): Promise<void> {
    await this.client.sendButtons(
      teamId,
      channelId,
      t('chartsTitle', lang),
      buttons.map((row) =>
        row.map((b) => ({ id: slackButtonId(b), title: fitButtonLabel(b.label, SLACK_BUTTON_TEXT_MAX) }))
      )
    );
  }

  async sendText(target: string, text: string): Promise<void> {
    const { teamId, channelId } = SlackChartSender.parseTarget(target);
    await this.client.sendText(teamId, channelId, text);
  }

  static target(teamId: string, channelId: string): string {
    return slackChartTarget(teamId, channelId);
  }

  private static parseTarget(target: string): { teamId: string; channelId: string } {
    const i = target.indexOf(':');
    return { teamId: target.slice(0, i), channelId: target.slice(i + 1) };
  }
}
