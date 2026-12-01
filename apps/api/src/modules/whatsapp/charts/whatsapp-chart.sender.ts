import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import {
  ChartChannel,
  ChartPickerButton,
  ChartSender,
  ChartSenderRegistry,
  fitButtonLabel,
  isAltButton,
} from '../../charts/chart-sender.registry';
import { WhatsAppClientService } from '../whatsapp-client.service';
import { t } from '../helpers/i18n';

/** WhatsApp caps a reply button title at 20 characters and a message at 3 buttons. */
const WA_BUTTON_TITLE_MAX = 20;
const WA_MAX_BUTTONS = 3;

/**
 * An alt button's 20-char title: `«name» (kind)`, name first. The name is shortened to keep the
 * kind visible; when even that does not fit, the whole title is cut.
 */
export function waAltTitle(b: ChartPickerButton): string {
  if (!b.short) return fitButtonLabel(b.label, WA_BUTTON_TITLE_MAX);
  const suffix = ` (${b.short.kind})`;
  const room = WA_BUTTON_TITLE_MAX - Array.from(suffix).length - 2;
  if (room < 3) return fitButtonLabel(`«${b.short.name}»${suffix}`, WA_BUTTON_TITLE_MAX);
  return `«${fitButtonLabel(b.short.name, room)}»${suffix}`;
}

/**
 * Picker button ids are `<typeIdx>:<periodIdx>` (or `g<groupIdx>:<typeIdx>:<periodIdx>`);
 * WhatsApp uses `--` as its separator (UUIDs contain `-`), so type rows become
 * `st--t--<ti>--<pi>`, the period list `st--p--<ti>--<pi>` and an "other group"
 * row `sg--<gi>--<ti>--<pi>`.
 */
export function waPickerId(kind: 't' | 'p' | 'g', buttonId: string): string {
  if (kind === 'g') return `sg--${buttonId.slice(1).replace(/:/g, '--')}`;
  return `st--${kind}--${buttonId.replace(/:/g, '--')}`;
}

/**
 * WhatsApp `ChartSender`. WhatsApp caps reply buttons at 3 and cannot edit a
 * sent message, so a chart is an image followed by two list messages (type,
 * period); every pick sends a fresh image. On-demand only, hence always inside
 * the 24-hour window — no template. `lang` is an optional extra argument (the
 * interface carries none) used only for the two list labels (type / period).
 */
@Injectable()
export class WhatsAppChartSender implements ChartSender, OnModuleInit {
  readonly channel: ChartChannel = 'whatsapp';
  private readonly logger = new Logger(WhatsAppChartSender.name);

  constructor(
    private readonly registry: ChartSenderRegistry,
    private readonly client: WhatsAppClientService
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
    const mediaId = await this.client.uploadMedia(png, 'image/png', 'chart.png');
    await this.client.sendImage(target, mediaId, caption);
    const alts = buttons.flat().filter(isAltButton);
    const picker = buttons
      .map((row) => row.filter((b) => !isAltButton(b)))
      .filter((row) => row.length > 0);
    // An ad-hoc chart has no picker: an empty list message would be rejected by Meta.
    if (picker.length > 0) await this.sendPicker(target, picker, lang);
    if (alts.length > 0) await this.sendAlternatives(target, alts);
  }

  /**
   * An ad-hoc chart's alternatives as reply buttons (`cha--<id>`; `ca--` is the AI chat
   * confirm). The body carries the full labels, since a title is cut at 20 characters. Like the
   * picker it follows an on-demand image, so it is inside the 24-hour window; a failure is
   * swallowed so it never reads as a failed chart.
   */
  private async sendAlternatives(target: string, alts: ChartPickerButton[]): Promise<void> {
    const shown = alts.slice(0, WA_MAX_BUTTONS);
    try {
      await this.client.sendButtons(
        target,
        shown.map((b) => b.label).join('\n'),
        shown.map((b) => ({ id: `cha--${b.id}`, title: waAltTitle(b) }))
      );
    } catch (err) {
      this.logger.warn(
        `adhoc alternative buttons failed after the image was sent: ${err instanceof Error ? err.message : err}`
      );
    }
  }

  /**
   * The two list messages: the current group's charts followed by one "-> <group>"
   * row per OTHER group (a list holds at most 10 rows; this is at most 5 + 2), then
   * the periods. Failures are swallowed so a failed picker after the image reads
   * as a picker problem, not a failed chart.
   */
  async sendPicker(
    target: string,
    buttons: ChartPickerButton[][],
    lang?: string,
    opts: { typesOnly?: boolean } = {}
  ): Promise<void> {
    const flat = buttons.flat();
    const types = flat.filter((b) => b.kind === 'type');
    const otherGroups = flat.filter((b) => b.kind === 'group' && !b.selected);
    const periods = flat.filter((b) => b.kind === 'period');
    const pickType = t('chartPickType', lang);
    const pickPeriod = t('chartPickPeriod', lang);
    try {
      await this.client.sendList(target, pickType, pickType, [
        ...types.map((b) => ({ id: waPickerId('t', b.id), title: b.label })),
        ...otherGroups.map((b) => ({ id: waPickerId('g', b.id), title: `→ ${b.label}` })),
      ]);
      if (opts.typesOnly) return;
      await this.client.sendList(
        target,
        pickPeriod,
        pickPeriod,
        periods.map((b) => ({ id: waPickerId('p', b.id), title: b.label }))
      );
    } catch (err) {
      this.logger.warn(
        `stats picker lists failed after the image was sent: ${err instanceof Error ? err.message : err}`
      );
    }
  }

  async sendText(target: string, text: string): Promise<void> {
    await this.client.sendText(target, text);
  }
}
