export interface DownloadedMedia {
    buffer: Buffer;
    mimeType: string;
}
export declare function downloadMedia(mediaId: string, accessToken: string): Promise<DownloadedMedia>;
