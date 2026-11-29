import { Injectable, OnModuleInit } from '@nestjs/common';
import {
  ChartChannel,
  ChartPickerButton,
  ChartSender,
  ChartSenderRegistry,
} from '../../charts/chart-sender.registry';
import { TelegramBotService } from '../telegram-bot.service';
import { toTelegramKeyboard } from './telegram-keyboard';

@Injectable()
export class TelegramChartSender implements ChartSender, OnModuleInit {
  readonly channel: ChartChannel = 'telegram';

  constructor(
    private readonly registry: ChartSenderRegistry,
    private readonly botService: TelegramBotService
  ) {}

  onModuleInit(): void {
    this.registry.register(this);
  }

  async sendChart(
    target: string,
    png: Buffer,
    caption: string,
    buttons: ChartPickerButton[][]
  ): Promise<void> {
    await this.botService.sendChartPhoto(target, png, caption, toTelegramKeyboard(buttons));
  }

  async sendText(target: string, text: string): Promise<void> {
    await this.botService.sendChartText(target, text);
  }
}
