import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'crypto';
import type { ReceiptDuplicateMatch } from '@budget/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { DAY_MS, expensePayee, isUserEnteredSource, payeesLooselyMatch } from '../anomaly/anomaly-helpers.util';
import { describeDuplicate } from '../../common/bot-i18n/shared-messages';

/**
 * The receipt file's fingerprint: SHA-256 of its base64 text, whitespace
 * removed. The app computes the same value on the device before uploading
 * anything (expo-crypto over the identical string), so the two sides must
 * never diverge — hash the base64 TEXT, not the decoded bytes.
 */
export function receiptFingerprint(base64: string): string {
  return createHash('sha256').update((base64 ?? '').replace(/\s/g, '')).digest('hex');
}

/**
 * Fingerprint of a receipt photographed in several parts: SHA-256 over every
 * part's base64 concatenated in order. Order-sensitive on purpose, and a
 * single part fingerprints exactly as `receiptFingerprint` does.
 */
export function receiptFingerprintParts(parts: string[]): string {
  return receiptFingerprint((parts ?? []).join(''));
}

export const RECEIPT_FINGERPRINT_PATTERN = /^[0-9a-f]{64}$/;

interface CandidateRow {
  id: string;
  clientId: string;
  merchant: string | null;
  description: string | null;
  amount: unknown;
  currencyCode: string;
  date: Date;
  source?: string | null;
  /** At most one live line item — only its presence matters. */
  items?: Array<{ id: string }>;
}

/**
 * A saved scan that read no line items: a screenshot of an order or a payment
 * confirmation, not a till receipt. It says no more than a bank row does, so
 * the itemised receipt of the same purchase may replace it (ABA-1073). A row
 * whose items were not loaded is NOT treated as one.
 */
function isScanWithoutItems(row: CandidateRow): boolean {
  return row.source === 'ocr' && Array.isArray(row.items) && row.items.length === 0;
}

const BANK_SOURCES = new Set(['notification', 'import']);

/**
 * Sources a receipt scan may be merged into on save (`mergeWithExpenseId`):
 * the bank's own copies, and the same purchase the user entered earlier —
 * typed in the app, said by voice or sent as text to a bot (ABA-743).
 */
export const RECEIPT_MERGEABLE_SOURCES = ['notification', 'import', 'manual', 'voice', 'telegram', 'whatsapp', 'slack'] as const;
const MERGEABLE = new Set<string>(RECEIPT_MERGEABLE_SOURCES);

/**
 * What a bot offers to merge a scanned receipt into (ABA-744): the stage-2
 * `likely` match when it is a bank or user-entered row. An `exact` match is the
 * same file already saved, and another `ocr` row is the same receipt scanned
 * twice — neither can be folded, so neither is offered. The exception is a saved
 * scan with no line items (`withoutItems`, ABA-1073).
 */
export function receiptMergeCandidate(
  match: ReceiptDuplicateMatch | null | undefined,
): { id: string; what: string } | undefined {
  if (!match || match.kind !== 'likely' || !(MERGEABLE.has(match.source ?? '') || match.withoutItems)) return undefined;
  return { id: match.expenseId, what: describeDuplicate(match) };
}

function toMatch(kind: ReceiptDuplicateMatch['kind'], row: CandidateRow, amountOnly = false): ReceiptDuplicateMatch {
  return {
    kind,
    expenseId: row.id,
    clientId: row.clientId,
    merchant: row.merchant,
    description: row.description,
    amount: Number(row.amount),
    currencyCode: row.currencyCode,
    date: row.date.toISOString(),
    source: (row.source ?? null) as ReceiptDuplicateMatch['source'],
    ...(amountOnly && { amountOnly: true }),
    ...(kind === 'likely' && isScanWithoutItems(row) && { withoutItems: true }),
  };
}

/**
 * Pure: the saved expense a freshly-read receipt most likely duplicates, by the
 * same rule the post-save duplicate alert uses (`detectDuplicateCharge`) —
 * same payee label, amount and currency within ±1 day. Candidates are already
 * filtered on amount/currency/date by the query; this decides the payee.
 *
 * A bank-captured copy (`notification`/`import`) names the shop the bank's way
 * (`ZABKA Z5712 WARSZAWA` vs the receipt's `Żabka`), so against those rows the
 * payee is matched loosely, and failing that a SINGLE bank row is accepted on
 * amount alone (`amountOnly`) — the same pairing `pickPushReceiptCounterpart`
 * uses after the save. It is a suggestion the user confirms, never a merge.
 * A user-entered row (app form, voice, bot text) is matched loosely too (ABA-743). On amount
 * alone it is offered only to an itemised receipt and only for an amount with cents: a round
 * sum repeats by chance, 123.45 within a day hardly does (ABA-1074).
 *
 * An itemised receipt is also paired with a saved scan that has no items: loose
 * payee, else a single such row on amount alone. A marketplace order is the
 * typical case — the confirmation names the marketplace, the receipt the seller
 * (ABA-1073). Without items on the new receipt neither side is the richer one.
 */
export function pickLikelyDuplicate(
  receipt: { merchant?: string | null; description?: string | null; receiptItems?: readonly unknown[] | null },
  candidates: CandidateRow[],
): ReceiptDuplicateMatch | null {
  const label = expensePayee(receipt);
  const hit = label ? candidates.find((c) => expensePayee(c) === label) : undefined;
  if (hit) return toMatch('likely', hit);
  const bank = candidates.filter((c) => BANK_SOURCES.has(c.source ?? ''));
  // A hand-entered row names the shop the short way (`Netto` vs the receipt's
  // `Netto nr 541`): loose payee, like a bank copy — but never amount alone (ABA-743).
  const bareScans = receipt.receiptItems?.length ? candidates.filter(isScanWithoutItems) : [];
  const loosePool = [
    ...candidates.filter((c) => BANK_SOURCES.has(c.source ?? '') || isUserEnteredSource(c.source)),
    ...bareScans,
  ];
  const loose = label ? loosePool.find((c) => payeesLooselyMatch(label, expensePayee(c))) : undefined;
  if (loose) return toMatch('likely', loose);
  const typed =
    receipt.receiptItems?.length
      ? candidates.filter((c) => isUserEnteredSource(c.source) && !Number.isInteger(Number(c.amount)))
      : [];
  const byAmount = bank.length ? bank : [...bareScans, ...typed];
  return byAmount.length === 1 ? toMatch('likely', byAmount[0], true) : null;
}

const SELECT = {
  id: true,
  clientId: true,
  merchant: true,
  description: true,
  amount: true,
  currencyCode: true,
  date: true,
  source: true,
  items: { where: { isDeleted: false }, select: { id: true }, take: 1 },
} as const;

/**
 * "Has this receipt been scanned before?" (ABA-603), asked twice: before OCR by
 * the file's fingerprint (free — no AI request is spent on a re-upload), and
 * after OCR by what the receipt says. Both are warnings only; nothing here
 * blocks a save. Every method is read-only and never throws — a failed check
 * must degrade to "no duplicate", never to a failed scan.
 */
@Injectable()
export class ReceiptDuplicateService {
  private readonly logger = new Logger(ReceiptDuplicateService.name);

  constructor(private readonly prisma: PrismaService) {}

  async findByFingerprint(accountId: string, fingerprint: string): Promise<ReceiptDuplicateMatch | null> {
    if (!RECEIPT_FINGERPRINT_PATTERN.test(fingerprint ?? '')) return null;
    try {
      const row = await this.prisma.expense.findFirst({
        where: { accountId, isDeleted: false, receiptFingerprint: fingerprint },
        orderBy: { createdAt: 'desc' },
        select: SELECT,
      });
      return row ? toMatch('exact', row as CandidateRow) : null;
    } catch (error) {
      this.logger.warn(`[ReceiptDuplicate] fingerprint lookup failed: ${error}`);
      return null;
    }
  }

  async findLikely(
    accountId: string,
    receipt: {
      merchant?: string | null;
      description?: string | null;
      amount: number;
      currencyCode: string;
      date: string | null | undefined;
      receiptItems?: readonly unknown[] | null;
    },
  ): Promise<ReceiptDuplicateMatch | null> {
    if (!receipt.date || !(receipt.amount > 0) || !receipt.currencyCode) return null;
    const date = new Date(receipt.date);
    if (Number.isNaN(date.getTime())) return null;
    try {
      const candidates = await this.prisma.expense.findMany({
        where: {
          accountId,
          isDeleted: false,
          amount: receipt.amount,
          currencyCode: receipt.currencyCode,
          date: { gte: new Date(date.getTime() - DAY_MS), lte: new Date(date.getTime() + DAY_MS) },
        },
        orderBy: { createdAt: 'desc' },
        take: 20,
        select: SELECT,
      });
      return pickLikelyDuplicate(receipt, candidates as CandidateRow[]);
    } catch (error) {
      this.logger.warn(`[ReceiptDuplicate] likely lookup failed: ${error}`);
      return null;
    }
  }
}
