import { OnModuleInit } from '@nestjs/common';
import { ChartChannel, ChartPickerButton, ChartSender, ChartSenderRegistry } from '../../charts/chart-sender.registry';
import { WhatsAppClientService } from '../whatsapp-client.service';
export declare function waPickerId(kind: 't' | 'p' | 'g', buttonId: string): string;
export declare class WhatsAppChartSender implements ChartSender, OnModuleInit {
    private readonly registry;
    private readonly client;
    readonly channel: ChartChannel;
    private readonly logger;
    constructor(registry: ChartSenderRegistry, client: WhatsAppClientService);
    onModuleInit(): void;
    sendChart(target: string, png: Buffer, caption: string, buttons: ChartPickerButton[][], lang?: string): Promise<void>;
    sendPicker(target: string, buttons: ChartPickerButton[][], lang?: string, opts?: {
        typesOnly?: boolean;
    }): Promise<void>;
    sendText(target: string, text: string): Promise<void>;
}
