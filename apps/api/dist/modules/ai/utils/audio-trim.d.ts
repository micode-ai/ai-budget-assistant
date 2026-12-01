export interface TrimResult {
    buffer: Buffer;
    outputDuration: number;
    inputDuration: number;
    trimmedSec: number;
}
export declare function probeDuration(buffer: Buffer, mimeType: string): Promise<number>;
export declare function trimSilence(buffer: Buffer, mimeType: string): Promise<TrimResult>;
