import type { ReceiptDuplicateMatch } from '@budget/shared-types';
import { PrismaService } from '../../database/prisma.service';
export declare function receiptFingerprint(base64: string): string;
export declare function receiptFingerprintParts(parts: string[]): string;
export declare const RECEIPT_FINGERPRINT_PATTERN: RegExp;
interface CandidateRow {
    id: string;
    clientId: string;
    merchant: string | null;
    description: string | null;
    amount: unknown;
    currencyCode: string;
    date: Date;
    source?: string | null;
}
export declare const RECEIPT_MERGEABLE_SOURCES: readonly ["notification", "import", "manual", "voice", "telegram", "whatsapp", "slack"];
export declare function receiptMergeCandidate(match: ReceiptDuplicateMatch | null | undefined): {
    id: string;
    what: string;
} | undefined;
export declare function pickLikelyDuplicate(receipt: {
    merchant?: string | null;
    description?: string | null;
}, candidates: CandidateRow[]): ReceiptDuplicateMatch | null;
export declare class ReceiptDuplicateService {
    private readonly prisma;
    private readonly logger;
    constructor(prisma: PrismaService);
    findByFingerprint(accountId: string, fingerprint: string): Promise<ReceiptDuplicateMatch | null>;
    findLikely(accountId: string, receipt: {
        merchant?: string | null;
        description?: string | null;
        amount: number;
        currencyCode: string;
        date: string | null | undefined;
    }): Promise<ReceiptDuplicateMatch | null>;
}
export {};
