import { ConfigService } from '@nestjs/config';
import { DownloadedMedia } from './helpers/download-media';
export interface WaButton {
    id: string;
    title: string;
}
export interface WaListRow {
    id: string;
    title: string;
    description?: string;
}
export declare class WhatsAppGraphError extends Error {
    readonly status: number;
    readonly code: number | null;
    constructor(message: string, status: number, code: number | null);
}
export declare class WhatsAppClientService {
    private readonly logger;
    private readonly accessToken;
    private readonly phoneNumberId;
    private readonly baseUrl;
    constructor(config: ConfigService);
    isConfigured(): boolean;
    sendText(to: string, body: string): Promise<string | undefined>;
    sendButtons(to: string, bodyText: string, buttons: WaButton[]): Promise<void>;
    sendList(to: string, bodyText: string, buttonLabel: string, rows: WaListRow[]): Promise<void>;
    downloadMedia(mediaId: string): Promise<DownloadedMedia>;
    uploadMedia(buffer: Buffer, mimeType: string, filename: string): Promise<string>;
    sendAudio(to: string, mediaId: string): Promise<string | undefined>;
    sendImage(to: string, mediaId: string, caption: string): Promise<string | undefined>;
    sendTemplate(to: string, name: string, languageCode: string, quickReplyPayload: string): Promise<string | undefined>;
    private normalize;
    private post;
    private toGraphError;
}
