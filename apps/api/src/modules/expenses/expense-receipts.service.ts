import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import type { ReceiptImagePart } from '@budget/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { ReceiptVaultFiltersDto } from './dto';
import { resolveExpenseRow } from './expense-row.util';
import { decodeReceiptParts, RECEIPT_PARTS_MAX_TOTAL, writeReceiptParts } from './receipt-parts.util';
import { buildReceiptVaultWhere } from './receipt-vault-where.util';

/** The receipt vault listing and the stored receipt image and its parts. */
@Injectable()
export class ExpenseReceiptsService {
  constructor(private readonly prisma: PrismaService) {}

  // ---- Receipt vault ----

  /**
   * Light metadata for every expense that has a stored receipt image. Never selects the
   * image bytes (the client fetches a thumbnail on demand). E2EE rows carry no readable
   * merchant/amount, so any text or amount filter excludes them.
   */
  async listReceipts(accountId: string, filters: ReceiptVaultFiltersDto) {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 30;
    const where = buildReceiptVaultWhere(accountId, filters);

    const [rows, total] = await Promise.all([
      this.prisma.expense.findMany({
        where,
        select: {
          id: true,
          clientId: true,
          merchant: true,
          description: true,
          amount: true,
          currencyCode: true,
          date: true,
          encryptedPayload: true,
          receiptMimeType: true,
        },
        orderBy: [{ date: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.expense.count({ where }),
    ]);

    return {
      data: rows.map((r) => ({
        id: r.id,
        clientId: r.clientId,
        merchant: r.merchant,
        description: r.description,
        amount: Number(r.amount),
        currencyCode: r.currencyCode,
        date: r.date,
        encrypted: !!r.encryptedPayload,
        isPdf: r.receiptMimeType === 'application/pdf',
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNext: page * limit < total,
        hasPrev: page > 1,
      },
    };
  }

  /**
   * The merchants the receipt vault can be filtered by: every readable merchant on an expense
   * with a stored receipt, most receipts first. Spellings that differ only in case are one
   * entry (the commonest spelling wins), matching the vault's case-insensitive filter.
   */
  async listReceiptMerchants(accountId: string): Promise<Array<{ name: string; count: number }>> {
    const groups = await this.prisma.expense.groupBy({
      by: ['merchant'],
      where: { accountId, isDeleted: false, receiptImage: { not: null }, encryptedPayload: null, merchant: { not: null } },
      _count: { _all: true },
    });
    const byKey = new Map<string, { name: string; count: number; best: number }>();
    for (const g of groups) {
      const name = (g.merchant ?? '').trim();
      if (!name) continue;
      const n = g._count._all;
      const key = name.toLowerCase();
      const cur = byKey.get(key);
      if (!cur) byKey.set(key, { name, count: n, best: n });
      else {
        cur.count += n;
        if (n > cur.best) { cur.name = name; cur.best = n; }
      }
    }
    return [...byKey.values()]
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, 300)
      .map(({ name, count }) => ({ name, count }));
  }

  // ---- Receipt Image ----

  async getReceiptImage(accountId: string, expenseId: string) {
    const expense = await this.prisma.expense.findFirst({
      where: {
        accountId,
        isDeleted: false,
        OR: [{ id: expenseId }, { clientId: expenseId }],
      },
      select: { receiptImage: true, receiptMimeType: true },
    });
    if (!expense) throw new NotFoundException('Expense not found');
    if (!expense.receiptImage) throw new NotFoundException('No receipt image found');
    return {
      imageBase64: expense.receiptImage.toString('base64'),
      mimeType: expense.receiptMimeType || 'image/jpeg',
    };
  }

  /**
   * Replaces part 1 only. A new receipt image starts a new receipt, so the old
   * parts 2..N are deleted with it (long-receipt spec, decision 1) — a client
   * saving a multi-part receipt uses `saveReceiptParts`.
   */
  async saveReceiptImage(
    accountId: string,
    expenseId: string,
    imageBase64: string,
    mimeType?: string,
  ) {
    const { id: expensePk } = await resolveExpenseRow(this.prisma, accountId, expenseId);
    const imageBuffer = Buffer.from(imageBase64, 'base64');

    await this.prisma.$transaction(async (tx: PrismaClient) => {
      await tx.expense.update({
        where: { id: expensePk },
        select: { id: true },
        data: {
          receiptImage: imageBuffer,
          receiptMimeType: mimeType ?? 'image/jpeg',
          syncVersion: { increment: 1 },
        },
      });
      await tx.expenseReceiptPart.deleteMany({ where: { expenseId: expensePk } });
    });
    return { success: true };
  }

  /** Deletes the receipt — part 1 and every further part — in one transaction. */
  async deleteReceiptImage(accountId: string, expenseId: string) {
    const { id: expensePk } = await resolveExpenseRow(this.prisma, accountId, expenseId);
    await this.prisma.$transaction(async (tx: PrismaClient) => {
      await tx.expense.update({
        where: { id: expensePk },
        select: { id: true },
        data: {
          receiptImage: null,
          receiptMimeType: null,
          syncVersion: { increment: 1 },
        },
      });
      await tx.expenseReceiptPart.deleteMany({ where: { expenseId: expensePk } });
    });
    return { success: true };
  }

  // ---- Receipt parts (a long receipt photographed in several parts) ----

  /**
   * Every part of the receipt, top to bottom: index 1 is `Expense.receiptImage`,
   * 2..N come from `expense_receipt_parts`. `[]` when the expense has no receipt.
   * Never used by list queries — the bytes are loaded for this one expense only.
   */
  async getReceiptParts(
    accountId: string,
    expenseId: string,
    from?: number,
  ): Promise<Array<{ index: number; imageBase64: string; mimeType: string }>> {
    if (from !== undefined && from >= 2) {
      // Parts-only read: never loads `receiptImage`, so a single-photo receipt
      // costs one tiny query and no bytes. Same account scoping as below.
      const row = await this.prisma.expense.findFirst({
        where: { accountId, isDeleted: false, OR: [{ id: expenseId }, { clientId: expenseId }] },
        select: {
          id: true,
          receiptParts: {
            where: { index: { gte: from } },
            select: { index: true, image: true, mimeType: true },
            orderBy: { index: 'asc' },
          },
        },
      });
      if (!row) throw new NotFoundException('Expense not found');
      return row.receiptParts.map((p) => ({
        index: p.index,
        imageBase64: Buffer.from(p.image).toString('base64'),
        mimeType: p.mimeType,
      }));
    }
    const expense = await this.prisma.expense.findFirst({
      where: { accountId, isDeleted: false, OR: [{ id: expenseId }, { clientId: expenseId }] },
      select: {
        id: true,
        receiptImage: true,
        receiptMimeType: true,
        receiptParts: { select: { index: true, image: true, mimeType: true }, orderBy: { index: 'asc' } },
      },
    });
    if (!expense) throw new NotFoundException('Expense not found');
    if (!expense.receiptImage) return [];
    return [
      {
        index: 1,
        imageBase64: Buffer.from(expense.receiptImage).toString('base64'),
        mimeType: expense.receiptMimeType || 'image/jpeg',
      },
      ...expense.receiptParts.map((p) => ({
        index: p.index,
        imageBase64: Buffer.from(p.image).toString('base64'),
        mimeType: p.mimeType,
      })),
    ];
  }

  /**
   * Replaces the whole receipt with `parts` (1–4, top to bottom) in one
   * transaction: part 1 onto `Expense.receiptImage`, 2..N into
   * `expense_receipt_parts`. A reader never sees a half-written receipt.
   */
  async saveReceiptParts(accountId: string, expenseId: string, parts: ReceiptImagePart[]) {
    const decoded = decodeReceiptParts(parts, 1, RECEIPT_PARTS_MAX_TOTAL);
    const { id: expensePk } = await resolveExpenseRow(this.prisma, accountId, expenseId);
    const [first, ...rest] = decoded;
    await this.prisma.$transaction(async (tx: PrismaClient) => {
      await tx.expense.update({
        where: { id: expensePk },
        select: { id: true },
        data: { receiptImage: first.image, receiptMimeType: first.mimeType, syncVersion: { increment: 1 } },
      });
      await writeReceiptParts(tx, expensePk, rest, true);
    });
    return { success: true };
  }
}
