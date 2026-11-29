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
 * Picker button ids are `<typeIdx>:<periodIdx>`; WhatsApp uses `--` as its
 * separator (UUIDs contain `-`), so row 0 (types) becomes `st--t--<ti>--<pi>`
 * and row 1 (periods) `st--p--<ti>--<pi>`.
 */
export function waPickerId(kind: 't' | 'p', buttonId: string): string {
  return `st--${kind}--${buttonId.replace(':', '--')}`;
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
    const [types = [], periods = []] = buttons;
    const pickType = t('chartPickType', lang);
    const pickPeriod = t('chartPickPeriod', lang);
    // The image is already delivered: a failed picker must not read as a failed chart.
    try {
      await this.client.sendList(
        target,
        pickType,
        pickType,
        types.map((b) => ({ id: waPickerId('t', b.id), title: b.label }))
      );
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
