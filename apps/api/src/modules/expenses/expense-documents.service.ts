import { assertNotOthersPrivate } from './expense-privacy.util';
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { ExpenseDocumentMeta } from '@budget/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { decodeExpenseDocument, EXPENSE_DOCUMENTS_MAX } from './expense-documents.util';

const META_SELECT = { id: true, name: true, mimeType: true, sizeBytes: true, createdAt: true } as const;

function toMeta(r: { id: string; name: string; mimeType: string; sizeBytes: number; createdAt: Date }): ExpenseDocumentMeta {
  return { id: r.id, name: r.name, mimeType: r.mimeType, sizeBytes: r.sizeBytes, createdAt: r.createdAt.toISOString() };
}

@Injectable()
export class ExpenseDocumentsService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveExpense(accountId: string, id: string) {
    const e = await this.prisma.expense.findFirst({
      where: { accountId, isDeleted: false, OR: [{ id }, { clientId: id }] },
      select: { id: true, encryptedPayload: true, isPrivate: true, userId: true },
    });
    if (!e) throw new NotFoundException('Expense not found');
    return e;
  }

  async list(accountId: string, expenseId: string): Promise<ExpenseDocumentMeta[]> {
    const e = await this.resolveExpense(accountId, expenseId);
    const rows = await this.prisma.expenseDocument.findMany({
      where: { expenseId: e.id },
      select: META_SELECT,
      orderBy: { createdAt: 'asc' },
    });
    return rows.map(toMeta);
  }

  async add(accountId: string, expenseId: string, body: { name?: unknown; mimeType?: unknown; dataBase64?: unknown }) {
    const doc = decodeExpenseDocument(body);
    const e = await this.resolveExpense(accountId, expenseId);
    assertNotOthersPrivate(e);
    if (e.encryptedPayload) throw new ConflictException('documents_encrypted');
    const count = await this.prisma.expenseDocument.count({ where: { expenseId: e.id } });
    if (count >= EXPENSE_DOCUMENTS_MAX) throw new ConflictException('documents_limit');
    const row = await this.prisma.expenseDocument.create({
      data: { expenseId: e.id, name: doc.name, mimeType: doc.mimeType, sizeBytes: doc.data.length, data: doc.data },
      select: META_SELECT,
    });
    return toMeta(row);
  }

  async get(accountId: string, expenseId: string, docId: string) {
    const e = await this.resolveExpense(accountId, expenseId);
    const row = await this.prisma.expenseDocument.findFirst({
      where: { id: docId, expenseId: e.id },
      select: { ...META_SELECT, data: true },
    });
    if (!row) throw new NotFoundException('Document not found');
    return { ...toMeta(row), dataBase64: Buffer.from(row.data).toString('base64') };
  }

  async remove(accountId: string, expenseId: string, docId: string) {
    const e = await this.resolveExpense(accountId, expenseId);
    assertNotOthersPrivate(e);
    const res = await this.prisma.expenseDocument.deleteMany({ where: { id: docId, expenseId: e.id } });
    if (res.count === 0) throw new NotFoundException('Document not found');
    return { success: true };
  }
}
