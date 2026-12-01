import { OnModuleInit } from '@nestjs/common';
import { ChartChannel, ChartPickerButton, ChartSender, ChartSenderRegistry } from '../../charts/chart-sender.registry';
import { SlackClientService } from '../slack-client.service';
export declare function slackPickerId(buttonId: string): string;
export declare class SlackChartSender implements ChartSender, OnModuleInit {
    private readonly registry;
    private readonly client;
    readonly channel: ChartChannel;
    private readonly logger;
    constructor(registry: ChartSenderRegistry, client: SlackClientService);
    onModuleInit(): void;
    sendChart(target: string, png: Buffer, caption: string, buttons: ChartPickerButton[][], lang?: string): Promise<void>;
    sendPicker(target: string, buttons: ChartPickerButton[][], lang?: string): Promise<void>;
    private postPicker;
    sendText(target: string, text: string): Promise<void>;
    static target(teamId: string, channelId: string): string;
    private static parseTarget;
}
