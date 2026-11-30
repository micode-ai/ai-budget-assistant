import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';

export interface ReceiptFile {
  buffer: Buffer;
  mimeType: string;
  filename: string;
  /** 1-based part index (1 = Expense.receiptImage). */
  index: number;
  /** jpeg/png can go as a chat photo everywhere; webp/PDF go as a document. */
  isPhoto: boolean;
}

const PHOTO_MIME = new Set(['image/jpeg', 'image/jpg', 'image/png']);

function extFor(mimeType: string): string {
  if (mimeType === 'application/pdf') return 'pdf';
  if (mimeType === 'image/png') return 'png';
  if (mimeType === 'image/webp') return 'webp';
  return 'jpg';
}

/**
 * Loads a stored receipt (part 1 from `Expense.receiptImage`, parts 2..N from
 * `ExpenseReceiptPart`) for a bot to send after a `show_receipt` reply. Always
 * scoped by `accountId` — the attachment's expense id came from the same
 * account's tool call, but the bot re-checks rather than trusting it.
 * Returns [] when the expense or its receipt is gone (deleted between the
 * tool call and the send).
 */
@Injectable()
export class ReceiptAttachmentService {
  constructor(private readonly prisma: PrismaService) {}

  async loadFiles(accountId: string, expenseId: string): Promise<ReceiptFile[]> {
    const expense = await this.prisma.expense.findFirst({
      where: { id: expenseId, accountId, isDeleted: false },
      select: {
        receiptImage: true,
        receiptMimeType: true,
        date: true,
        receiptParts: { orderBy: { index: 'asc' }, select: { index: true, image: true, mimeType: true } },
      },
    });
    if (!expense?.receiptImage) return [];

    const day = expense.date.toISOString().slice(0, 10);
    const raw = [
      { index: 1, image: expense.receiptImage, mimeType: expense.receiptMimeType || 'image/jpeg' },
      ...expense.receiptParts,
    ];
    return raw.map((p) => ({
      buffer: Buffer.from(p.image),
      mimeType: p.mimeType,
      filename: `receipt-${day}${raw.length > 1 ? `-${p.index}` : ''}.${extFor(p.mimeType)}`,
      index: p.index,
      isPhoto: PHOTO_MIME.has(p.mimeType),
    }));
  }
}
