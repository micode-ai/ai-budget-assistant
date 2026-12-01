import { Injectable, Logger } from '@nestjs/common';
import { ChartsService } from './charts.service';
import { AdhocChartService } from './adhoc/adhoc-chart.service';
import { AdhocAlternativesService } from './adhoc/adhoc-alternatives.service';
import type { AdhocChartSpec, Alt, ResolvedKind } from './adhoc/adhoc-chart.types';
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

const ALT_KIND_KEY: Record<ResolvedKind, string> = {
  project: 'adhocAltKindProject',
  category: 'adhocAltKindCategory',
  tag: 'adhocAltKindTag',
  merchant: 'adhocAltKindMerchant',
  text: 'adhocAltKindText',
};

const ALT_SHORT_KEY: Record<ResolvedKind, string> = {
  project: 'adhocAltShortProject',
  category: 'adhocAltShortCategory',
  tag: 'adhocAltShortTag',
  merchant: 'adhocAltShortMerchant',
  text: 'adhocAltShortText',
};

/** The full button label ("Show as category «X»"); each channel shortens it to its own limit. */
export function adhocAltLabel(alt: Alt, language: string): string {
  return t('adhocAltButton', language, { kind: t(ALT_KIND_KEY[alt.kind], language), name: alt.name });
}

/** An alternative as a button: full label plus the parts of a short `«name» (kind)` title. */
function adhocAltButton(id: string, alt: Alt, language: string): ChartPickerButton {
  return {
    id,
    label: adhocAltLabel(alt, language),
    kind: 'alt',
    short: { name: alt.name, kind: t(ALT_SHORT_KEY[alt.kind], language) },
  };
}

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
    private readonly adhoc: AdhocChartService,
    private readonly alternatives: AdhocAlternativesService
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
   * Delivers a `draw_chart` image: no picker (an ad-hoc chart has no preset to switch). When
   * the series has `alternatives`, one button per alternative (one per row) redraws the chart
   * under that reading; otherwise `sendChart` gets no buttons. A clarification outcome sends
   * nothing - the chat text already asked the question - unless `clarificationText` is given
   * (a button tap has no chat text, so it must answer something). Never throws.
   */
  async deliverAdhoc(
    channel: ChartChannel,
    target: string,
    userId: string,
    accountId: string,
    spec: AdhocChartSpec,
    language: string,
    clarificationText?: string
  ): Promise<void> {
    const sender = this.registry.get(channel);
    if (!sender) {
      this.logger.warn(`no chart sender registered for ${channel}`);
      return;
    }
    try {
      const outcome = await this.adhoc.getPng(userId, accountId, spec);
      if (outcome.ok) {
        const buttons = await this.alternativeButtons(
          userId,
          accountId,
          spec,
          outcome.alternatives,
          language
        );
        await sender.sendChart(target, outcome.png, outcome.caption, buttons, language);
      } else if ('refusal' in outcome) {
        await sender.sendText(target, refusalMessage(outcome.refusal, language));
      } else if (clarificationText) {
        await sender.sendText(target, clarificationText);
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

  /**
   * A tap on an alternative button: redraws the stored spec through `deliverAdhoc` (same gates,
   * same metering). An expired id, another user's button, or an account the user no longer
   * belongs to answers with `adhocAltExpired` and draws nothing. A redraw that comes back
   * ambiguous at the forced level (the resolver offered the first of several names) answers
   * with `adhocAltAmbiguous`, so a tap never goes unanswered. Never throws.
   */
  async deliverAlternative(
    channel: ChartChannel,
    target: string,
    altId: string,
    userId: string,
    language: string
  ): Promise<void> {
    const sender = this.registry.get(channel);
    if (!sender) {
      this.logger.warn(`no chart sender registered for ${channel}`);
      return;
    }
    let stored: Awaited<ReturnType<AdhocAlternativesService['load']>>;
    try {
      stored = await this.alternatives.load(altId, userId);
    } catch (err) {
      this.logger.warn(`adhoc alternative load failed: ${err instanceof Error ? err.message : err}`);
      stored = null;
    }
    if (!stored) {
      try {
        await sender.sendText(target, t('adhocAltExpired', language));
      } catch (e) {
        this.logger.warn(`alternative expiry notice failed: ${e instanceof Error ? e.message : e}`);
      }
      return;
    }
    await this.deliverAdhoc(
      channel,
      target,
      userId,
      stored.accountId,
      stored.spec,
      language,
      t('adhocAltAmbiguous', language)
    );
  }

  /** One row per alternative; a failed store (or an id collision twice) drops that button, not the chart. */
  private async alternativeButtons(
    userId: string,
    accountId: string,
    spec: AdhocChartSpec,
    alternatives: Alt[],
    language: string
  ): Promise<ChartPickerButton[][]> {
    const rows: ChartPickerButton[][] = [];
    for (const alt of alternatives) {
      try {
        const id = await this.alternatives.store(userId, accountId, spec, alt);
        rows.push([adhocAltButton(id, alt, language)]);
      } catch (err) {
        this.logger.warn(`adhoc alternative store failed: ${err instanceof Error ? err.message : err}`);
      }
    }
    return rows;
  }
}
