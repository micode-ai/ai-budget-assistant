import { Injectable, Logger } from '@nestjs/common';
import { ChartsService } from './charts.service';
import { AdhocChartService } from './adhoc/adhoc-chart.service';
import type { AdhocChartSpec } from './adhoc/adhoc-chart.types';
import {
  ChartChannel,
  ChartPickerButton,
  ChartSenderRegistry,
  pickerButtons,
} from './chart-sender.registry';
import type { ChartRequest } from './chart-types';
import { resolvePickerTier } from './picker-tier';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { createBotT, refusalMessage, sharedMessages } from '../../common/bot-i18n/shared-messages';

const t = createBotT(sharedMessages, { markup: 'html' });

/**
 * Delivers the chart a chat reply asked for (`ChatResponse.attachment`) through
 * the channel's ChartSender, after the text. Never throws: a render/send failure
 * becomes the localised `chartRenderFailed` text, so the three bot chat handlers
 * share one implementation and a chart can never turn a good reply into an error.
 */
@Injectable()
export class ChartDeliveryService {
  private readonly logger = new Logger(ChartDeliveryService.name);

  constructor(
    private readonly charts: ChartsService,
    private readonly registry: ChartSenderRegistry,
    private readonly subscriptions: SubscriptionsService,
    private readonly adhoc: AdhocChartService
  ) {}

  /**
   * The one getChart -> refusal -> tier -> picker-buttons flow. Throws on a render
   * failure; the callers (`deliver`, the Telegram /stats edit path) own the
   * `chartRenderFailed` reply.
   */
  async prepare(
    userId: string,
    accountId: string,
    req: ChartRequest,
    language: string,
    groupIdx?: number
  ): Promise<
    | { ok: true; png: Buffer; caption: string; buttons: ChartPickerButton[][] }
    | { ok: false; text: string }
  > {
    const outcome = await this.charts.getChart(userId, accountId, req);
    if (!outcome.ok) return { ok: false, text: refusalMessage(outcome.refusal, language) };
    const tier = await resolvePickerTier(this.subscriptions, userId, this.logger);
    return {
      ok: true,
      png: outcome.png,
      caption: outcome.caption,
      buttons: pickerButtons(language, req, tier, groupIdx),
    };
  }

  /** Picker rows for `req` showing group `groupIdx`, with no render (a group tap keeps the chart). */
  async pickerFor(
    userId: string,
    req: ChartRequest,
    language: string,
    groupIdx: number
  ): Promise<ChartPickerButton[][]> {
    const tier = await resolvePickerTier(this.subscriptions, userId, this.logger);
    return pickerButtons(language, req, tier, groupIdx);
  }

  /** Re-sends only the picker through channels that cannot edit in place (WhatsApp, Slack). Never throws. */
  async deliverPicker(
    channel: ChartChannel,
    target: string,
    userId: string,
    req: ChartRequest,
    language: string,
    groupIdx: number
  ): Promise<void> {
    const sender = this.registry.get(channel);
    if (!sender?.sendPicker) {
      this.logger.warn(`no picker sender registered for ${channel}`);
      return;
    }
    try {
      await sender.sendPicker(
        target,
        await this.pickerFor(userId, req, language, groupIdx),
        language,
        { typesOnly: true }
      );
    } catch (err) {
      this.logger.warn(`chart picker failed: ${err instanceof Error ? err.message : err}`);
    }
  }

  async deliver(
    channel: ChartChannel,
    target: string,
    userId: string,
    accountId: string,
    req: ChartRequest,
    language: string
  ): Promise<void> {
    const sender = this.registry.get(channel);
    if (!sender) {
      this.logger.warn(`no chart sender registered for ${channel}`);
      return;
    }
    try {
      const prepared = await this.prepare(userId, accountId, req, language);
      if (!prepared.ok) {
        await sender.sendText(target, prepared.text);
        return;
      }
      await sender.sendChart(target, prepared.png, prepared.caption, prepared.buttons, language);
    } catch (err) {
      this.logger.warn(`chat chart failed: ${err instanceof Error ? err.message : err}`);
      try {
        await sender.sendText(target, t('chartRenderFailed', language));
      } catch (e) {
        this.logger.warn(`chart failure notice failed: ${e instanceof Error ? e.message : e}`);
      }
    }
  }

  /**
   * Delivers a `draw_chart` image: no picker (an ad-hoc chart has no preset to switch),
   * so `sendChart` gets no buttons. A clarification outcome sends nothing - the chat
   * text already asked the question. Never throws.
   */
  async deliverAdhoc(
    channel: ChartChannel,
    target: string,
    userId: string,
    accountId: string,
    spec: AdhocChartSpec,
    language: string
  ): Promise<void> {
    const sender = this.registry.get(channel);
    if (!sender) {
      this.logger.warn(`no chart sender registered for ${channel}`);
      return;
    }
    try {
      const outcome = await this.adhoc.getPng(userId, accountId, spec);
      if (outcome.ok) {
        await sender.sendChart(target, outcome.png, outcome.caption, [], language);
      } else if ('refusal' in outcome) {
        await sender.sendText(target, refusalMessage(outcome.refusal, language));
      }
    } catch (err) {
      this.logger.warn(`adhoc chart failed: ${err instanceof Error ? err.message : err}`);
      try {
        await sender.sendText(target, t('chartRenderFailed', language));
      } catch (e) {
        this.logger.warn(`chart failure notice failed: ${e instanceof Error ? e.message : e}`);
      }
    }
  }
}
