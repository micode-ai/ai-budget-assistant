import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ChatActionResult, ChatReceiptAttachment } from '@budget/shared-types';
import { PrismaService } from '../../../database/prisma.service';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
/** How many matches the tool looks at; the newest is shown, the rest are only counted. */
const MATCH_WINDOW = 20;

export type ShowReceiptReason = 'encrypted' | 'no_receipts' | 'no_match';

/**
 * `show_receipt` — a READ tool that finds ONE expense with a stored receipt
 * photo/PDF and hands it back as a chat attachment. It never returns image
 * bytes: the bot chat handler loads and sends the file after the text reply
 * (`ReceiptAttachmentService`), and the app renders a receipt card from
 * `actionResult.data` that opens the expense. Everything the model may say
 * (merchant, date, amount) is read from the row, never asked of the model.
 *
 * Encrypted accounts (`encryptionTier >= 1`) are refused: merchant and
 * description are ciphertext there, so neither the search nor the narration
 * can work. Tier 2 never reaches the model at all (chat.service).
 */
@Injectable()
export class AiReceiptToolsService {
  constructor(private readonly prisma: PrismaService) {}

  async executeShowReceipt(data: Record<string, unknown>, accountId: string): Promise<ChatActionResult> {
    const account = await this.prisma.account.findFirst({
      where: { id: accountId },
      select: { encryptionTier: true },
    });
    if ((account?.encryptionTier ?? 0) >= 1) {
      return this.notFound('encrypted');
    }

    const base: Prisma.ExpenseWhereInput = {
      accountId,
      isDeleted: false,
      receiptImage: { not: null },
    };

    const where: Prisma.ExpenseWhereInput = { ...base };
    const and: Prisma.ExpenseWhereInput[] = [];

    const date = typeof data.date === 'string' && ISO_DATE.test(data.date) ? data.date : null;
    const startDate = typeof data.startDate === 'string' && ISO_DATE.test(data.startDate) ? data.startDate : null;
    const endDate = typeof data.endDate === 'string' && ISO_DATE.test(data.endDate) ? data.endDate : null;
    if (date) {
      where.date = new Date(`${date}T00:00:00.000Z`);
    } else if (startDate || endDate) {
      const range: Prisma.DateTimeFilter = {};
      if (startDate) range.gte = new Date(`${startDate}T00:00:00.000Z`);
      if (endDate) range.lte = new Date(`${endDate}T00:00:00.000Z`);
      where.date = range;
    }

    const amount = typeof data.amount === 'number' && Number.isFinite(data.amount) && data.amount > 0 ? data.amount : null;
    if (amount !== null) {
      where.amount = { gte: new Prisma.Decimal(amount).minus(0.005), lte: new Prisma.Decimal(amount).plus(0.005) };
    }

    const keyword = typeof data.keyword === 'string' ? data.keyword.trim().slice(0, 100) : '';
    if (keyword) {
      and.push({
        OR: [
          { merchant: { contains: keyword, mode: 'insensitive' } },
          { description: { contains: keyword, mode: 'insensitive' } },
          { items: { some: { isDeleted: false, description: { contains: keyword, mode: 'insensitive' } } } },
        ],
      });
    }
    if (and.length) where.AND = and;

    const matches = await this.prisma.expense.findMany({
      where,
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      take: MATCH_WINDOW,
      select: {
        id: true,
        merchant: true,
        description: true,
        amount: true,
        currencyCode: true,
        date: true,
        receiptMimeType: true,
        _count: { select: { receiptParts: true } },
      },
    });

    if (matches.length === 0) {
      // Tell the model whether the account has ANY receipt, so it can say
      // "no receipt matches" vs "you have no saved receipt photos".
      const any = await this.prisma.expense.findFirst({ where: base, select: { id: true } });
      return this.notFound(any ? 'no_match' : 'no_receipts');
    }

    const hit = matches[0];
    const dateIso = hit.date.toISOString().slice(0, 10);
    const partCount = 1 + hit._count.receiptParts;
    const attachment: ChatReceiptAttachment = { kind: 'receipt', expenseId: hit.id };
    return {
      actionType: 'show_receipt',
      success: true,
      data: {
        found: true,
        expenseId: hit.id,
        merchant: hit.merchant ?? null,
        description: hit.description ?? null,
        amount: Number(hit.amount),
        currencyCode: hit.currencyCode,
        date: dateIso,
        partCount,
        isPdf: hit.receiptMimeType === 'application/pdf',
        otherMatches: matches.length - 1,
        summary:
          'The receipt is shown to the user right after this message (as a photo in a messenger, as a receipt card in the app). ' +
          'Say in one short sentence which receipt it is, using only merchant/description, date and amount from this data. ' +
          (matches.length > 1
            ? 'Other receipts also matched (`otherMatches`): add that this is the newest one and they can name a date, store or amount to pick another. '
            : '') +
          'Never claim you cannot show images.',
        attachment,
      },
    };
  }

  private notFound(reason: ShowReceiptReason): ChatActionResult {
    const summary: Record<ShowReceiptReason, string> = {
      encrypted:
        'This account is end-to-end encrypted, so the assistant cannot read or send its receipts. Tell the user to open the expense in the app (Expenses tab) to see the receipt photo.',
      no_receipts:
        'The account has no expense with a saved receipt photo or PDF. Tell the user plainly; receipts are saved when they scan a receipt in the app or send a receipt photo to the bot.',
      no_match:
        'No expense with a saved receipt matched. Tell the user and suggest naming the store, date or amount differently (e.g. the store name as printed on the receipt).',
    };
    return {
      actionType: 'show_receipt',
      success: true,
      data: { found: false, reason, summary: summary[reason] },
    };
  }
}
