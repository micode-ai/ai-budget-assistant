import { visibleExpenseWhere } from '../../common/privacy/privacy-context';
import { HttpException, HttpStatus, Injectable, ServiceUnavailableException } from '@nestjs/common';
import type { Writable } from 'stream';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { ZipStreamWriter } from '../../common/utils/zip-stream';
import { csvCell } from '../../common/utils/csv';
import { BackupsService } from './backups.service';
import { loadProfile, loadUserRecords } from './data-export-records';

export const DATA_EXPORT_MAX_ATTACHMENT_BYTES = 100 * 1024 * 1024;
export const DATA_EXPORT_PER_HOUR = 5;
/** A client that accepts no bytes for this long is dropped, so it cannot sit on the only slot. */
export const DATA_EXPORT_STALL_MS = 60_000;
const HOUR_MS = 60 * 60 * 1000;

const CSV_HEADER = 'account,type,date,amount,currency,category,merchant,description,notes,planned,debt,encrypted';

const EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'application/pdf': 'pdf',
};

export interface DataExportPlan {
  userId: string;
  accounts: Array<{
    id: string;
    name: string;
    type: string;
    currencyCode: string;
    role: string;
    owned: boolean;
    archived: boolean;
    encryptionTier: number;
  }>;
}

/** A file or folder name that is safe inside a ZIP; letters of any alphabet survive. */
export function safeName(value: string | null | undefined, fallback: string): string {
  const slug = (value ?? '')
    .replace(/[^\p{L}\p{N}.]+/gu, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 40);
  return slug || fallback;
}

const README = `AI Budget - export of your data

profile.json        your profile, settings, payment methods, subscription, accounts and linked chats
user-data.json      chats, goals, transfers, investments, shopping lists and your other records
transactions.csv    every expense and income in one table
accounts/*/backup.json   one file per account; it can be imported with Settings > Data > Import Backup

Accounts you own are exported whole. From accounts that other people own you get only the entries
you added yourself, plus the categories, tags and projects needed to read them.

End-to-end encrypted accounts are exported as stored on the server: protected fields are inside
"encryptedPayload" and can only be read by the app with your key. Their amounts may be empty in
transactions.csv. Keep a readable copy from the app (Reports) before you delete your profile.

Not included: passwords, sign-in tokens and encryption keys, deleted items, other people's data,
changes a device has not synced yet, and files the app computes from the data above.
`;

@Injectable()
export class DataExportService {
  /** One export per process: each holds a whole account in memory and the API heap is small. */
  private busy = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
    private readonly backups: BackupsService,
  ) {}

  /**
   * Everything that can still answer with an HTTP error. Takes the export slot, which
   * `stream` gives back — a caller that gets a plan must call `stream`.
   */
  async prepare(userId: string): Promise<DataExportPlan> {
    if (this.busy) {
      throw new HttpException({ code: 'EXPORT_BUSY', message: 'Another export is running, try again shortly' }, HttpStatus.TOO_MANY_REQUESTS);
    }
    this.busy = true;
    try {
      let hits: number;
      try {
        hits = await this.cache.incrementWindow(`data-export:${userId}`, HOUR_MS);
      } catch {
        throw new ServiceUnavailableException('Export is temporarily unavailable');
      }
      if (hits > DATA_EXPORT_PER_HOUR) {
        throw new HttpException({ code: 'EXPORT_RATE_LIMITED', message: 'Export limit reached, try again in an hour' }, HttpStatus.TOO_MANY_REQUESTS);
      }
      const memberships = await this.prisma.accountMember.findMany({
        where: { userId },
        select: {
          role: true,
          account: {
            select: { id: true, name: true, type: true, currencyCode: true, ownerId: true, isActive: true, archivedAt: true, encryptionTier: true },
          },
        },
        orderBy: { createdAt: 'asc' },
      });
      return {
        userId,
        accounts: memberships.map(({ role, account }) => ({
          id: account.id,
          name: account.name,
          type: account.type,
          currencyCode: account.currencyCode,
          role,
          owned: account.ownerId === userId,
          archived: !account.isActive || !!account.archivedAt,
          encryptionTier: account.encryptionTier,
        })),
      };
    } catch (e) {
      this.busy = false;
      throw e;
    }
  }

  async stream(plan: DataExportPlan, includeReceipts: boolean, out: Writable): Promise<void> {
    try {
      await this.write(plan, includeReceipts, out);
    } finally {
      this.busy = false;
    }
  }

  private async write(plan: DataExportPlan, includeReceipts: boolean, out: Writable): Promise<void> {
    const zip = new ZipStreamWriter((chunk) => writeChunk(out, chunk));
    const json = (name: string, value: unknown) => zip.addFile(name, Buffer.from(JSON.stringify(value), 'utf8'));
    const text = (name: string, value: string) => zip.addFile(name, Buffer.from(value, 'utf8'));
    const { userId, accounts } = plan;

    await text('README.txt', README);
    await json('profile.json', { exportedAt: new Date().toISOString(), ...(await loadProfile(this.prisma, userId)), accounts });
    await json('user-data.json', await loadUserRecords(this.prisma, userId, accounts.filter((a) => a.owned).map((a) => a.id)));

    const csv: string[] = [CSV_HEADER];
    let attachmentBytes = 0;
    let incomplete = false;
    for (const account of accounts) {
      if (out.destroyed) throw new Error('client disconnected');
      const folder = `accounts/${safeName(account.name, 'account')}_${account.id.slice(0, 8)}`;
      const authorOnly = account.owned ? undefined : userId;
      const backup = await this.backups.buildBackup(account.id, authorOnly);
      // Search vectors are internal and large.
      await zip.addFile(
        `${folder}/backup.json`,
        Buffer.from(JSON.stringify(backup, (key, value) => (key === 'embedding' ? undefined : value)), 'utf8'),
      );
      await this.appendCsv(csv, account.name, backup.data.expenses, backup.data.incomes);

      if (includeReceipts && !incomplete) {
        let used = await this.addAttachments(zip, folder, account.id, authorOnly, attachmentBytes);
        if (!used.incomplete) used = await this.addIncomeFiles(zip, folder, account.id, userId, used.bytes);
        if (!used.incomplete) used = await this.addShoppingPhotos(zip, folder, account.id, authorOnly, used.bytes);
        attachmentBytes = used.bytes;
        incomplete = used.incomplete;
      }
    }

    await text('transactions.csv', '﻿' + csv.join('\r\n') + '\r\n');
    if (incomplete) {
      await text(
        'export-incomplete.txt',
        'Receipt photos and attachments stopped at the 100 MB limit. Export the rest from the receipt vault, a date range at a time.\n',
      );
    }
    await zip.finish();
  }

  private async appendCsv(csv: string[], accountName: string, expenses: any[], incomes: any[]) {
    // System categories are global rows, so the account's own list does not name them all.
    const ids = [...new Set([...expenses, ...incomes].map((r) => r.categoryId).filter(Boolean))] as string[];
    const names = new Map(
      (await this.prisma.category.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })).map((c) => [c.id, c.name]),
    );
    const push = (type: 'expense' | 'income', r: any) => {
      const encrypted = !!r.encryptedPayload;
      const amount = Number(r.amount);
      csv.push(
        [
          accountName,
          type,
          new Date(r.date).toISOString().slice(0, 10),
          // Tier 2 stores 0 in place of the real amount.
          encrypted && amount === 0 ? '' : amount,
          r.currencyCode,
          names.get(r.categoryId) ?? '',
          r.merchant,
          r.description,
          r.notes,
          r.isPlanned ? 'yes' : '',
          r.isDebt ? 'yes' : '',
          encrypted ? 'yes' : '',
        ]
          .map(csvCell)
          .join(','),
      );
    };
    for (const e of expenses) push('expense', e);
    for (const i of incomes) push('income', i);
  }

  /** Receipt pages and attached documents, one expense's bytes in memory at a time. */
  private async addAttachments(
    zip: ZipStreamWriter,
    folder: string,
    accountId: string,
    authorUserId: string | undefined,
    startBytes: number,
  ): Promise<{ bytes: number; incomplete: boolean }> {
    const mine = authorUserId ? { userId: authorUserId } : {};
    const rows = await this.prisma.expense.findMany({
      where: {
        accountId,
        isDeleted: false,
        encryptedPayload: null,
        ...mine,
        ...visibleExpenseWhere(),
        OR: [{ receiptImage: { not: null } }, { documents: { some: {} } }],
      },
      select: { id: true, date: true },
      orderBy: [{ date: 'desc' }, { id: 'desc' }],
    });

    let bytes = startBytes;
    for (const { id, date } of rows) {
      const row = await this.prisma.expense.findFirst({
        where: { id, accountId, isDeleted: false },
        select: {
          receiptImage: true,
          receiptMimeType: true,
          receiptParts: { select: { index: true, image: true, mimeType: true }, orderBy: { index: 'asc' } },
          documents: { select: { id: true, name: true, data: true } },
        },
      });
      if (!row) continue;
      const stem = `${folder}/receipts/${date.toISOString().slice(0, 10)}_${id.slice(0, 8)}`;
      const files = [
        ...(row.receiptImage
          ? [
              { name: `${stem}.${EXT[row.receiptMimeType ?? ''] ?? 'jpg'}`, data: row.receiptImage },
              ...row.receiptParts.map((p) => ({ name: `${stem}_p${p.index}.${EXT[p.mimeType] ?? 'jpg'}`, data: p.image })),
            ]
          : []),
        ...row.documents.map((d) => ({ name: `${stem}_${d.id.slice(0, 8)}_${safeName(d.name, 'attachment')}`, data: d.data })),
      ];
      const size = files.reduce((n, f) => n + f.data.length, 0);
      if (bytes + size > DATA_EXPORT_MAX_ATTACHMENT_BYTES) return { bytes, incomplete: true };
      bytes += size;
      for (const f of files) await zip.addFile(f.name, f.data, date);
    }
    // A policy has no author, so its files go only to the account's owner.
    if (!authorUserId) return this.addPolicyFiles(zip, folder, accountId, bytes);
    return { bytes, incomplete: false };
  }

  /** Payslips and invoices are their author's alone, so even the owner gets only their own. */
  private async addIncomeFiles(
    zip: ZipStreamWriter,
    folder: string,
    accountId: string,
    userId: string,
    startBytes: number,
  ): Promise<{ bytes: number; incomplete: boolean }> {
    const income = { accountId, userId, isDeleted: false, encryptedPayload: null };
    const rows = await this.prisma.incomeDocument.findMany({
      where: { income },
      select: { id: true, sizeBytes: true, income: { select: { date: true } } },
      orderBy: { createdAt: 'asc' },
    });
    let bytes = startBytes;
    for (const { id, sizeBytes, income: row } of rows) {
      if (bytes + sizeBytes > DATA_EXPORT_MAX_ATTACHMENT_BYTES) return { bytes, incomplete: true };
      const doc = await this.prisma.incomeDocument.findFirst({
        where: { id, income },
        select: { name: true, data: true },
      });
      if (!doc) continue;
      bytes += sizeBytes;
      const stem = `${folder}/income-documents/${row.date.toISOString().slice(0, 10)}_${id.slice(0, 8)}`;
      await zip.addFile(`${stem}_${safeName(doc.name, 'attachment')}`, doc.data, row.date);
    }
    return { bytes, incomplete: false };
  }

  private async addPolicyFiles(
    zip: ZipStreamWriter,
    folder: string,
    accountId: string,
    startBytes: number,
  ): Promise<{ bytes: number; incomplete: boolean }> {
    const rows = await this.prisma.policyDocument.findMany({
      where: { subscription: { accountId } },
      select: { id: true, sizeBytes: true },
      orderBy: { createdAt: 'asc' },
    });
    let bytes = startBytes;
    for (const { id, sizeBytes } of rows) {
      if (bytes + sizeBytes > DATA_EXPORT_MAX_ATTACHMENT_BYTES) return { bytes, incomplete: true };
      const doc = await this.prisma.policyDocument.findFirst({
        where: { id, subscription: { accountId } },
        select: { name: true, data: true, createdAt: true },
      });
      if (!doc) continue;
      bytes += sizeBytes;
      await zip.addFile(`${folder}/policies/${id.slice(0, 8)}_${safeName(doc.name, 'attachment')}`, doc.data, doc.createdAt);
    }
    return { bytes, incomplete: false };
  }

  private async addShoppingPhotos(
    zip: ZipStreamWriter,
    folder: string,
    accountId: string,
    authorOnly: string | undefined,
    startBytes: number,
  ): Promise<{ bytes: number; incomplete: boolean }> {
    const rows = await this.prisma.shoppingListItem.findMany({
      where: { accountId, isDeleted: false, photoKey: { not: null }, ...(authorOnly ? { addedByUserId: authorOnly } : {}) },
      select: { id: true, rawLabel: true },
      orderBy: { createdAt: 'asc' },
    });
    let bytes = startBytes;
    for (const { id, rawLabel } of rows) {
      const photo = await this.prisma.shoppingListItemPhoto.findUnique({ where: { itemId: id } });
      if (!photo) continue;
      if (bytes + photo.data.length > DATA_EXPORT_MAX_ATTACHMENT_BYTES) return { bytes, incomplete: true };
      bytes += photo.data.length;
      const ext = photo.mimeType === 'image/jpeg' ? 'jpg' : photo.mimeType.slice('image/'.length);
      await zip.addFile(`${folder}/shopping/${id.slice(0, 8)}_${safeName(rawLabel, 'item')}.${ext}`, photo.data, photo.createdAt);
    }
    return { bytes, incomplete: false };
  }
}

/**
 * Writes with backpressure. A client that goes away emits `close` and never `drain`; waiting for
 * `drain` alone would hang and keep the concurrency slot for good.
 */
async function writeChunk(out: Writable, chunk: Buffer): Promise<void> {
  if (out.destroyed) throw new Error('client disconnected');
  if (out.write(chunk)) return;
  await new Promise<void>((resolve, reject) => {
    const stalled = setTimeout(() => out.destroy(), DATA_EXPORT_STALL_MS);
    const done = () => {
      clearTimeout(stalled);
      out.off('drain', done);
      out.off('close', done);
      if (out.destroyed) reject(new Error('client disconnected'));
      else resolve();
    };
    out.on('drain', done);
    out.on('close', done);
  });
}
