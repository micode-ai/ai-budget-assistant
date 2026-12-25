import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Writable } from 'stream';
import { once } from 'events';
import { PrismaService } from '../../database/prisma.service';
import { ZipStreamWriter } from '../../common/utils/zip-stream';
import { csvCell } from '../../common/utils/csv';
import type { IncomeVaultFiltersDto } from './dto';

export const INCOME_EXPORT_MAX_FILES = 300;
export const INCOME_EXPORT_MAX_BYTES = 100 * 1024 * 1024;

const EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};

export interface IncomeExportFile {
  documentId: string;
  mimeType: string;
  sizeBytes: number;
  date: Date;
  description: string | null;
  amount: number;
  currencyCode: string;
  category: string;
}

export interface IncomeExportPlan {
  files: IncomeExportFile[];
  truncated: boolean;
  skippedEncrypted: number;
}

export function incomeExportFileName(f: Pick<IncomeExportFile, 'date' | 'description' | 'documentId' | 'mimeType'>): string {
  const slug =
    (f.description ?? '')
      .normalize('NFKD')
      .replace(/[^A-Za-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 30) || 'income';
  return `income/${f.date.toISOString().slice(0, 10)}_${slug}_${f.documentId.slice(0, 8)}.${EXT[f.mimeType] ?? 'bin'}`;
}

/**
 * The income side of the document vault: files attached to incomes, listed and exported.
 * A payslip says far more than the income row, so every query is narrowed to the incomes the
 * caller added — the account owner included (same rule as IncomeDocumentsService).
 */
@Injectable()
export class IncomeVaultService {
  constructor(private readonly prisma: PrismaService) {}

  /** The one place the vault's income filter is built: list, plan and byte reads all use it. */
  private where(accountId: string, userId: string, filters: IncomeVaultFiltersDto): any {
    const income: any = { accountId, userId, isDeleted: false };
    if (filters.startDate || filters.endDate) {
      // `Income.date` is a DATE column, so both bounds are plain calendar days.
      income.date = {
        ...(filters.startDate ? { gte: new Date(filters.startDate.slice(0, 10)) } : {}),
        ...(filters.endDate ? { lte: new Date(filters.endDate.slice(0, 10)) } : {}),
      };
    }
    const amount = {
      ...(filters.minAmount !== undefined ? { gte: filters.minAmount } : {}),
      ...(filters.maxAmount !== undefined ? { lte: filters.maxAmount } : {}),
    };
    const hasAmount = Object.keys(amount).length > 0;
    if (hasAmount) income.amount = amount;
    const search = filters.search?.trim();
    if (search || hasAmount) income.encryptedPayload = null;

    const where: any = { income };
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { income: { description: { contains: search, mode: 'insensitive' } } },
      ];
    }
    return where;
  }

  private select() {
    return {
      id: true,
      name: true,
      mimeType: true,
      sizeBytes: true,
      income: {
        select: {
          id: true,
          date: true,
          description: true,
          amount: true,
          currencyCode: true,
          encryptedPayload: true,
          category: { select: { name: true } },
        },
      },
    } as const;
  }

  private readonly order = [{ income: { date: 'desc' as const } }, { id: 'desc' as const }];

  async list(accountId: string, userId: string, filters: IncomeVaultFiltersDto) {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 30;
    const where = this.where(accountId, userId, filters);
    const [rows, total] = await Promise.all([
      this.prisma.incomeDocument.findMany({
        where,
        select: this.select(),
        orderBy: this.order,
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.incomeDocument.count({ where }),
    ]);
    return {
      data: rows.map((r) => {
        const encrypted = !!r.income.encryptedPayload;
        return {
          documentId: r.id,
          incomeId: r.income.id,
          name: r.name,
          mimeType: r.mimeType,
          sizeBytes: r.sizeBytes,
          date: r.income.date,
          description: encrypted ? null : r.income.description,
          category: encrypted ? null : (r.income.category?.name ?? null),
          amount: encrypted ? 0 : Number(r.income.amount),
          currencyCode: r.income.currencyCode,
          encrypted,
        };
      }),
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

  /** Metadata pass (no bytes). An empty plan is a valid answer; `assertNotEmpty` turns it into an error. */
  async plan(accountId: string, userId: string, filters: IncomeVaultFiltersDto): Promise<IncomeExportPlan> {
    const where = this.where(accountId, userId, filters);
    const filteredOutAlready = where.income.encryptedPayload === null;
    const [rows, skippedEncrypted] = await Promise.all([
      this.prisma.incomeDocument.findMany({
        where: { ...where, income: { ...where.income, encryptedPayload: null } },
        select: this.select(),
        orderBy: this.order,
        take: INCOME_EXPORT_MAX_FILES + 1,
      }),
      filteredOutAlready
        ? Promise.resolve(0)
        : this.prisma.incomeDocument.count({
            where: { ...where, income: { ...where.income, encryptedPayload: { not: null } } },
          }),
    ]);
    return {
      files: rows.slice(0, INCOME_EXPORT_MAX_FILES).map((r) => ({
        documentId: r.id,
        mimeType: r.mimeType,
        sizeBytes: r.sizeBytes,
        date: r.income.date,
        description: r.income.description,
        amount: Number(r.income.amount),
        currencyCode: r.income.currencyCode,
        category: r.income.category?.name ?? '',
      })),
      truncated:
        rows.length > INCOME_EXPORT_MAX_FILES ||
        rows.slice(0, INCOME_EXPORT_MAX_FILES).reduce((n, r) => n + r.sizeBytes, 0) > INCOME_EXPORT_MAX_BYTES,
      skippedEncrypted,
    };
  }

  assertNotEmpty(plan: IncomeExportPlan): void {
    if (plan.files.length > 0) return;
    if (plan.skippedEncrypted > 0) {
      throw new ConflictException({
        code: 'RECEIPT_EXPORT_ENCRYPTED',
        message: 'Encrypted documents must be exported on the device',
      });
    }
    throw new NotFoundException('No documents match these filters');
  }

  /** Adds `income/*` and `income-index.csv` to an open archive, one file in memory at a time. */
  async write(
    zip: ZipStreamWriter,
    accountId: string,
    userId: string,
    plan: IncomeExportPlan,
  ): Promise<{ bytes: number; incomplete: boolean }> {
    if (plan.files.length === 0) return { bytes: 0, incomplete: false };
    const csv: string[] = ['date,description,amount,currency,category,file'];
    let bytes = 0;
    let incomplete = plan.truncated;
    for (const f of plan.files) {
      if (bytes + f.sizeBytes > INCOME_EXPORT_MAX_BYTES) {
        incomplete = true;
        break;
      }
      const doc = await this.prisma.incomeDocument.findFirst({
        where: { id: f.documentId, income: { accountId, userId, isDeleted: false } },
        select: { data: true },
      });
      if (!doc) continue;
      bytes += f.sizeBytes;
      const name = incomeExportFileName(f);
      await zip.addFile(name, doc.data, f.date);
      csv.push(
        [f.date.toISOString().slice(0, 10), f.description, f.amount, f.currencyCode, f.category, name]
          .map(csvCell)
          .join(','),
      );
    }
    await zip.addFile('income-index.csv', Buffer.from('﻿' + csv.join('\r\n') + '\r\n', 'utf8'));
    return { bytes, incomplete };
  }

  /** The income-only archive. */
  async stream(accountId: string, userId: string, plan: IncomeExportPlan, out: Writable): Promise<void> {
    const zip = new ZipStreamWriter(async (chunk) => {
      if (out.destroyed) throw new Error('client disconnected');
      if (!out.write(chunk)) await once(out, 'drain');
    });
    const { incomplete } = await this.write(zip, accountId, userId, plan);
    if (incomplete) {
      await zip.addFile(
        'export-incomplete.txt',
        Buffer.from('The export stopped at its limit. Pick a shorter period and export the rest separately.\n'),
      );
    }
    await zip.finish();
  }
}
