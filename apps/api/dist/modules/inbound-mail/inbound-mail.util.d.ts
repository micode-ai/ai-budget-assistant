export declare function generateInboundToken(): string;
export declare function inboundDedupKey(messageIdHash: string, contentHash?: string | null): string;
export type SniffedKind = {
    kind: 'pdf' | 'image';
    mimeType: string;
} | null;
export declare function sniffDocument(buf: Buffer): SniffedKind;
export declare function textContentHash(text: string): string;
export declare function looksLikeReceiptText(text: string): boolean;
export declare function senderDomain(fromAddress: string): string;
export declare function tokenLogId(token: string): string;
