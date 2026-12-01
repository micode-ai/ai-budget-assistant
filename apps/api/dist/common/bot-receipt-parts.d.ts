import type { ReceiptImagePart } from '@budget/shared-types';
import type { CacheService } from './cache/cache.service';
import type { OcrService, ReceiptExpense } from '../modules/ai/services/ocr.service';
import type { UsageTrackingService } from '../modules/subscriptions/usage-tracking.service';
export declare const MAX_BOT_PARTS = 4;
export declare const MAX_BOT_PART_BYTES = 1572864;
export declare function pendingPointerKey(prefix: string, chatId: string, userId: string): string;
export declare function base64ByteLength(base64: string): number;
export type AppendPartResult = 'ok' | 'full' | 'too_large' | 'expired';
export declare function appendPart(cache: CacheService, receiptKey: string, part: ReceiptImagePart, ttlSec: number): Promise<AppendPartResult>;
export declare function canBePart(base64: string, mimeType: string): boolean;
export declare const RECEIPT_BUSY_TTL_SEC = 300;
export declare const OCR_COST_PER_PART = 2;
export declare function withReceiptLock(cache: CacheService, lockKey: string, work: () => Promise<void>): Promise<boolean>;
export interface PartsPendingReceipt {
    userId: string;
    accountId: string;
    parts?: ReceiptImagePart[];
    caption?: string;
}
export type PartRefusal = 'full' | 'too_large' | 'expired' | 'unreadable';
export type ContinuationResult<T> = {
    status: 'limit';
} | {
    status: 'refused';
    reason: PartRefusal;
} | {
    status: 'superseded';
} | {
    status: 'ok';
    receipt: ReceiptExpense;
    data: T;
};
export interface ContinuationDeps {
    cache: CacheService;
    subscriptions: Pick<UsageTrackingService, 'trackAiUsage' | 'refundAiUsage'>;
    ocr: Pick<OcrService, 'parseReceiptParts'>;
}
export interface ContinuationArgs<T> {
    receiptKey: string;
    part: ReceiptImagePart;
    userId: string;
    accountId: string;
    ttlSec: number;
    onCharged?: () => Promise<void>;
    onAppended?: () => Promise<void>;
    apply: (current: T, receipt: ReceiptExpense) => T;
}
export declare function continueReceiptWithPart<T extends PartsPendingReceipt>(deps: ContinuationDeps, args: ContinuationArgs<T>): Promise<ContinuationResult<T>>;
export declare function partRefusalMessage(reason: PartRefusal): {
    key: string;
    params?: Record<string, string>;
};
