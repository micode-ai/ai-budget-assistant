export interface DownloadedFile {
    buffer: Buffer;
    mimeType: string;
}
export declare function downloadSlackFile(urlPrivateDownload: string, botToken: string, mimeType: string): Promise<DownloadedFile>;
