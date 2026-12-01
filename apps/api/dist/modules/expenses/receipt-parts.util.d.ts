import { RECEIPT_PART_MIME_TYPES } from '../ai/utils/sanitize';
export declare const RECEIPT_PARTS_MAX_TOTAL = 4;
export declare const RECEIPT_EXTRA_PARTS_MAX: number;
export declare const RECEIPT_PART_MAX_BYTES: number;
export declare const RECEIPT_PART_MAX_BASE64_CHARS: number;
export { RECEIPT_PART_MIME_TYPES };
export interface StoredReceiptPart {
    image: Buffer;
    mimeType: string;
}
export declare function decodeReceiptParts(parts: unknown, min: number, max: number): StoredReceiptPart[];
