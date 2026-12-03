import { PassThrough } from 'stream';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { csvCell, exportFileName, ReceiptVaultExportService } from './receipt-vault-export.service';

function make(rows: any[], encryptedCount = 0, byId: Record<string, any> = {}) {
  const prisma: any = {
    expense: {
      findMany: jest.fn().mockResolvedValue(rows),
      count: jest.fn().mockResolvedValue(encryptedCount),
      findFirst: jest.fn(({ where }: any) => Promise.resolve(byId[where.id] ?? null)),
    },
  };
  return { svc: new ReceiptVaultExportService(prisma), prisma };
}

const meta = (id: string) => ({ id, date: new Date('2026-03-05T00:00:00Z'), merchant: 'Lidl', amount: 12.5, currencyCode: 'PLN', category: { name: 'Food' } });

describe('ReceiptVaultExportService', () => {
  it('csvCell quotes and defuses formulas', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(csvCell(-5)).toBe('-5');
  });

  it('builds ASCII-safe file names', () => {
    expect(exportFileName(new Date('2026-03-05T00:00:00Z'), 'Żabka / 24h', 'abcdef123456', 2, 'application/pdf')).toBe(
      'receipts/2026-03-05_Z-abka-24h_abcdef12_p2.pdf',
    );
  });

  it('404s when nothing matches and 409s when only encrypted rows do', async () => {
    await expect(make([]).svc.plan('a', {})).rejects.toBeInstanceOf(NotFoundException);
    await expect(make([], 3).svc.plan('a', {})).rejects.toBeInstanceOf(ConflictException);
  });

  it('plans scoped to the account, never selecting bytes, excluding encrypted', async () => {
    const { svc, prisma } = make([meta('e1')]);
    const plan = await svc.plan('acc-1', {});
    const args = prisma.expense.findMany.mock.calls[0][0];
    expect(args.where).toMatchObject({ accountId: 'acc-1', isDeleted: false, encryptedPayload: null });
    expect(args.select.receiptImage).toBeUndefined();
    expect(plan.ids).toHaveLength(1);
    expect(plan.truncated).toBe(false);
  });

  it('flags truncation past the file cap', async () => {
    const rows = Array.from({ length: 101 }, (_, i) => meta(`e${i}`));
    const plan = await make(rows).svc.plan('a', {});
    expect(plan.ids).toHaveLength(100);
    expect(plan.truncated).toBe(true);
  });

  it('streams every part plus index.csv, scoped to the account', async () => {
    const byId = {
      e1: {
        receiptImage: Buffer.from('img1'),
        receiptMimeType: 'image/jpeg',
        receiptParts: [{ index: 2, image: Buffer.from('img2'), mimeType: 'image/png' }],
      },
    };
    const { svc, prisma } = make([meta('e1')], 0, byId);
    const plan = await svc.plan('acc-1', {});
    const out = new PassThrough();
    const chunks: Buffer[] = [];
    out.on('data', (c) => chunks.push(c));
    await svc.stream('acc-1', plan, out);
    const zip = Buffer.concat(chunks).toString('latin1');
    expect(prisma.expense.findFirst.mock.calls[0][0].where).toMatchObject({ accountId: 'acc-1' });
    expect(zip).toContain('_p2.png');
    expect(zip).toContain('index.csv');
    expect(zip).toContain('2026-03-05,Lidl,12.5,PLN,Food,');
  });

  it('aborts when the client is gone', async () => {
    const { svc } = make([meta('e1')], 0, { e1: { receiptImage: Buffer.from('x'), receiptMimeType: null, receiptParts: [] } });
    const plan = await svc.plan('a', {});
    const out = new PassThrough();
    out.destroy();
    await expect(svc.stream('a', plan, out)).rejects.toThrow('client disconnected');
  });
});
