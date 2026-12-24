import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { ExpenseDocumentMeta } from '@budget/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { decodeExpenseDocument, EXPENSE_DOCUMENTS_MAX } from '../expenses/expense-documents.util';

const META_SELECT = { id: true, name: true, mimeType: true, sizeBytes: true, createdAt: true } as const;

function toMeta(r: { id: string; name: string; mimeType: string; sizeBytes: number; createdAt: Date }): ExpenseDocumentMeta {
  return { id: r.id, name: r.name, mimeType: r.mimeType, sizeBytes: r.sizeBytes, createdAt: r.createdAt.toISOString() };
}

/**
 * Payslips and invoices on an income. A payslip says far more than the income row does, so only the
 * member who added the income can see or change its files, the account owner included.
 * Types and caps are those of expense documents.
 */
@Injectable()
export class IncomeDocumentsService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveOwnIncome(accountId: string, userId: string, id: string) {
    const where = { accountId, isDeleted: false, OR: [{ id }, { clientId: id }] };
    // The caller's row first: `clientId` is client-chosen, so another member's row may answer to the same id.
    const own = await this.prisma.income.findFirst({
      where: { ...where, userId },
      select: { id: true, encryptedPayload: true },
    });
    if (own) return own;
    const other = await this.prisma.income.findFirst({ where, select: { id: true } });
    if (other) throw new ForbiddenException('documents_forbidden');
    throw new NotFoundException('Income not found');
  }

  /** Ids (server and client) of the caller's incomes that have a file, for the paperclip mark. */
  async marks(accountId: string, userId: string): Promise<{ incomeIds: string[] }> {
    const rows = await this.prisma.income.findMany({
      where: { accountId, userId, isDeleted: false, documents: { some: {} } },
      select: { id: true, clientId: true },
    });
    return { incomeIds: [...new Set(rows.flatMap((r) => [r.id, r.clientId]))] };
  }

  async list(accountId: string, userId: string, incomeId: string): Promise<ExpenseDocumentMeta[]> {
    const income = await this.resolveOwnIncome(accountId, userId, incomeId);
    const rows = await this.prisma.incomeDocument.findMany({
      where: { incomeId: income.id },
      select: META_SELECT,
      orderBy: { createdAt: 'asc' },
    });
    return rows.map(toMeta);
  }

  async add(accountId: string, userId: string, incomeId: string, body: { name?: unknown; mimeType?: unknown; dataBase64?: unknown }) {
    const doc = decodeExpenseDocument(body);
    const income = await this.resolveOwnIncome(accountId, userId, incomeId);
    if (income.encryptedPayload) throw new ConflictException('documents_encrypted');
    const count = await this.prisma.incomeDocument.count({ where: { incomeId: income.id } });
    if (count >= EXPENSE_DOCUMENTS_MAX) throw new ConflictException('documents_limit');
    const row = await this.prisma.incomeDocument.create({
      data: { incomeId: income.id, name: doc.name, mimeType: doc.mimeType, sizeBytes: doc.data.length, data: doc.data },
      select: META_SELECT,
    });
    return toMeta(row);
  }

  async get(accountId: string, userId: string, incomeId: string, docId: string) {
    const income = await this.resolveOwnIncome(accountId, userId, incomeId);
    const row = await this.prisma.incomeDocument.findFirst({
      where: { id: docId, incomeId: income.id },
      select: { ...META_SELECT, data: true },
    });
    if (!row) throw new NotFoundException('Document not found');
    return { ...toMeta(row), dataBase64: Buffer.from(row.data).toString('base64') };
  }

  async remove(accountId: string, userId: string, incomeId: string, docId: string) {
    const income = await this.resolveOwnIncome(accountId, userId, incomeId);
    const res = await this.prisma.incomeDocument.deleteMany({ where: { id: docId, incomeId: income.id } });
    if (res.count === 0) throw new NotFoundException('Document not found');
    return { success: true };
  }
}
