import { ConfigService } from '@nestjs/config';
import { DownloadedFile } from './helpers/download-file';
import { SlackInstallationService } from './slack-installation.service';
export interface SlackSelectOption {
    value: string;
    label: string;
}
export interface SlackButton {
    id: string;
    title: string;
}
export declare class SlackClientService {
    private readonly installations;
    private readonly logger;
    private readonly envBotToken;
    private readonly clients;
    private readonly botUserIdByToken;
    constructor(config: ConfigService, installations: SlackInstallationService);
    isConfigured(): boolean;
    private tokenFor;
    private clientForToken;
    private clientFor;
    getBotUserId(teamId: string): Promise<string>;
    sendText(teamId: string, channel: string, text: string): Promise<void>;
    sendButtons(teamId: string, channel: string, bodyText: string, buttons: SlackButton[] | SlackButton[][]): Promise<string | undefined>;
    sendSelect(teamId: string, channel: string, bodyText: string, actionId: string, placeholder: string, options: SlackSelectOption[]): Promise<void>;
    postPlaceholder(teamId: string, channel: string, text: string): Promise<string | undefined>;
    updateText(teamId: string, channel: string, ts: string, text: string): Promise<void>;
    updateButtons(teamId: string, channel: string, ts: string, bodyText: string, buttons: SlackButton[]): Promise<void>;
    deleteMessage(teamId: string, channel: string, ts: string): Promise<void>;
    replyText(teamId: string, channel: string, ts: string | undefined, text: string): Promise<void>;
    replyButtons(teamId: string, channel: string, ts: string | undefined, bodyText: string, buttons: SlackButton[]): Promise<string | undefined>;
    downloadFile(teamId: string, urlPrivateDownload: string, mimeType: string): Promise<DownloadedFile>;
    openDm(teamId: string, slackUserId: string): Promise<string>;
    uploadFile(teamId: string, channelId: string, file: Buffer, filename: string, text: string): Promise<void>;
    uploadAudio(teamId: string, channelId: string, audio: Buffer, text: string): Promise<void>;
    private buildButtonBlocks;
}
