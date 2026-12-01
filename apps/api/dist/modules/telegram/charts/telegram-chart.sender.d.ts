import { OnModuleInit } from '@nestjs/common';
import { ChartChannel, ChartPickerButton, ChartSender, ChartSenderRegistry } from '../../charts/chart-sender.registry';
import { TelegramBotService } from '../telegram-bot.service';
export declare class TelegramChartSender implements ChartSender, OnModuleInit {
    private readonly registry;
    private readonly botService;
    readonly channel: ChartChannel;
    constructor(registry: ChartSenderRegistry, botService: TelegramBotService);
    onModuleInit(): void;
    sendChart(target: string, png: Buffer, caption: string, buttons: ChartPickerButton[][]): Promise<void>;
    sendText(target: string, text: string): Promise<void>;
}
