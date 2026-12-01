export type EncodingHint = 'auto' | 'utf-8' | 'windows-1250';
export declare function decodeCsvBuffer(buf: Buffer, hint?: EncodingHint): string;
