import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import {
  ChartChannel,
  ChartPickerButton,
  ChartSender,
  ChartSenderRegistry,
} from '../../charts/chart-sender.registry';
import { WhatsAppClientService } from '../whatsapp-client.service';
import { t } from '../helpers/i18n';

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
    // An ad-hoc chart has no picker: an empty list message would be rejected by Meta.
    if (buttons.length > 0) await this.sendPicker(target, buttons, lang);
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
