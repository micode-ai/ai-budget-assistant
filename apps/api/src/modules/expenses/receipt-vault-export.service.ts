import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Writable } from 'stream';
import { once } from 'events';
import { PrismaService } from '../../database/prisma.service';
import { ZipStreamWriter } from '../../common/utils/zip-stream';
import { csvCell } from '../../common/utils/csv';
import { buildReceiptVaultWhere } from './receipt-vault-where.util';
import type { ReceiptVaultFiltersDto } from './dto';
import { IncomeVaultService, type IncomeExportPlan } from '../incomes/income-vault.service';

export const RECEIPT_EXPORT_MAX_FILES = 100;
export const RECEIPT_EXPORT_MAX_BYTES = 100 * 1024 * 1024;

const EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'application/pdf': 'pdf',
};

export { csvCell };

export function exportFileName(date: Date, merchant: string | null, id: string, part: number, mime: string): string {
  const slug =
    (merchant ?? '')
      .normalize('NFKD')
      .replace(/[^A-Za-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 30) || 'receipt';
  const suffix = part > 1 ? `_p${part}` : '';
  return `receipts/${date.toISOString().slice(0, 10)}_${slug}_${id.slice(0, 8)}${suffix}.${EXT[mime] ?? 'jpg'}`;
}

export interface ReceiptExportPlan {
  ids: Array<{ id: string; date: Date; merchant: string | null; amount: number; currencyCode: string; category: string }>;
  truncated: boolean;
  skippedEncrypted: number;
  /** The caller's income documents, when `includeIncome` asked for them. */
  income?: { userId: string; plan: IncomeExportPlan };
}

@Injectable()
export class ReceiptVaultExportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly incomeVault: IncomeVaultService,
  ) {}

  /** Cheap metadata pass (no bytes) so headers and errors are decided before streaming starts. */
  async plan(accountId: string, userId: string, filters: ReceiptVaultFiltersDto): Promise<ReceiptExportPlan> {
    // Only the date range carries over: the other filters describe expenses.
    const income =
      filters.includeIncome === 'true'
        ? {
            userId,
            plan: await this.incomeVault.plan(accountId, userId, {
              startDate: filters.startDate,
              endDate: filters.endDate,
            }),
          }
        : undefined;
    const incomeFiles = income?.plan.files.length ?? 0;
    const base = buildReceiptVaultWhere(accountId, filters);
    // A text/amount filter already excludes E2EE rows, so none were "skipped" by the export.
    const filteredOutAlready = base.encryptedPayload === null;
    const [rows, skippedEncrypted] = await Promise.all([
      this.prisma.expense.findMany({
        where: { ...base, encryptedPayload: null },
        select: {
          id: true,
          date: true,
          merchant: true,
          amount: true,
          currencyCode: true,
          category: { select: { name: true } },
        },
        orderBy: [{ date: 'desc' }, { id: 'desc' }],
        take: RECEIPT_EXPORT_MAX_FILES + 1,
      }),
      filteredOutAlready
        ? Promise.resolve(0)
        : this.prisma.expense.count({ where: { ...base, encryptedPayload: { not: null } } }),
    ]);
    const skipped = skippedEncrypted + (income?.plan.skippedEncrypted ?? 0);
    if (rows.length === 0 && incomeFiles === 0) {
      if (skipped > 0) {
        throw new ConflictException({
          code: 'RECEIPT_EXPORT_ENCRYPTED',
          message: 'Encrypted receipts must be exported on the device',
        });
      }
      throw new NotFoundException('No receipts match these filters');
    }
    return {
      ids: rows.slice(0, RECEIPT_EXPORT_MAX_FILES).map((r) => ({
        id: r.id,
        date: r.date,
        merchant: r.merchant,
        amount: Number(r.amount),
        currencyCode: r.currencyCode,
        category: r.category?.name ?? '',
      })),
      truncated: rows.length > RECEIPT_EXPORT_MAX_FILES,
      skippedEncrypted: skipped,
      income,
    };
  }

  /** Streams the archive into `out`, holding one receipt's bytes at a time. */
  async stream(accountId: string, plan: ReceiptExportPlan, out: Writable): Promise<void> {
    const zip = new ZipStreamWriter(async (chunk) => {
      if (out.destroyed) throw new Error('client disconnected');
      if (!out.write(chunk)) await once(out, 'drain');
    });
    const csv: string[] = ['date,merchant,amount,currency,category,file'];
    // Income files go first: they are small and the reason a tax-year export exists. They share
    // the byte budget, because the native client buffers the whole archive.
    const income = plan.income
      ? await this.incomeVault.write(zip, accountId, plan.income.userId, plan.income.plan)
      : { bytes: 0, incomplete: false };
    let bytes = income.bytes;
    let incomplete = income.incomplete;

    for (const meta of plan.ids) {
      if (out.destroyed) throw new Error('client disconnected');
      const row = await this.prisma.expense.findFirst({
        where: { id: meta.id, accountId, isDeleted: false },
        select: {
          receiptImage: true,
          receiptMimeType: true,
          receiptParts: { select: { index: true, image: true, mimeType: true }, orderBy: { index: 'asc' } },
        },
      });
      if (!row?.receiptImage) continue;
      const files = [
        { part: 1, data: row.receiptImage, mime: row.receiptMimeType || 'image/jpeg' },
        ...row.receiptParts.map((p) => ({ part: p.index, data: p.image, mime: p.mimeType })),
      ];
      const size = files.reduce((n, f) => n + f.data.length, 0);
      if (bytes + size > RECEIPT_EXPORT_MAX_BYTES) {
        incomplete = true;
        break;
      }
      bytes += size;
      for (const f of files) {
        const name = exportFileName(meta.date, meta.merchant, meta.id, f.part, f.mime);
        await zip.addFile(name, f.data, meta.date);
        csv.push(
          [meta.date.toISOString().slice(0, 10), meta.merchant, meta.amount, meta.currencyCode, meta.category, name]
            .map(csvCell)
            .join(','),
        );
      }
    }
    if (incomplete) {
      await zip.addFile(
        'export-incomplete.txt',
        Buffer.from('The export stopped at the size limit. Pick a shorter period or narrow the receipt filters, and export the rest separately.\n'),
      );
    }
    await zip.addFile('index.csv', Buffer.from('﻿' + csv.join('\r\n') + '\r\n', 'utf8'));
    await zip.finish();
  }
}
