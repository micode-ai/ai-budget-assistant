import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { ExpenseDocumentsService } from './expense-documents.service';
import { decodeExpenseDocument, sanitizeDocumentName, EXPENSE_DOCUMENT_MAX_BYTES } from './expense-documents.util';

const b64 = (n: number) => Buffer.alloc(n, 1).toString('base64');

describe('expense document util', () => {
  it('rejects bad mime, empty, oversize and nameless uploads', () => {
    expect(() => decodeExpenseDocument({ name: 'a', mimeType: 'text/html', dataBase64: b64(5) })).toThrow('document_mime');
    expect(() => decodeExpenseDocument({ name: 'a', mimeType: 'application/pdf', dataBase64: '' })).toThrow('document_empty');
    expect(() => decodeExpenseDocument({ name: 'a', mimeType: 'application/pdf', dataBase64: b64(EXPENSE_DOCUMENT_MAX_BYTES + 1) })).toThrow('document_size');
    expect(() => decodeExpenseDocument({ name: '  ', mimeType: 'application/pdf', dataBase64: b64(5) })).toThrow(BadRequestException);
  });
  it('strips path parts from names and normalises image/jpg', () => {
    expect(sanitizeDocumentName('..\\..\\etc/inv.pdf')).toBe('inv.pdf');
    expect(decodeExpenseDocument({ name: 'w.jpg', mimeType: 'image/JPG', dataBase64: b64(5) }).mimeType).toBe('image/jpeg');
  });
});

describe('ExpenseDocumentsService', () => {
  const make = (over: Record<string, unknown> = {}) => {
    const prisma: any = {
      expense: { findFirst: jest.fn().mockResolvedValue({ id: 'e1', encryptedPayload: null }) },
      expenseDocument: {
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn().mockResolvedValue({ id: 'd1', name: 'a.pdf', mimeType: 'application/pdf', sizeBytes: 5, createdAt: new Date(0) }),
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      ...over,
    };
    return { prisma, svc: new ExpenseDocumentsService(prisma) };
  };
  const body = { name: 'a.pdf', mimeType: 'application/pdf', dataBase64: b64(5) };

  it('scopes the expense lookup by account', async () => {
    const { svc, prisma } = make();
    await svc.add('acc', 'e1', body);
    expect(prisma.expense.findFirst.mock.calls[0][0].where.accountId).toBe('acc');
  });
  it('stops at the per-expense limit', async () => {
    const { svc, prisma } = make();
    prisma.expenseDocument.count.mockResolvedValue(3);
    await expect(svc.add('acc', 'e1', body)).rejects.toThrow('documents_limit');
  });
  it('refuses encrypted expenses', async () => {
    const { svc, prisma } = make();
    prisma.expense.findFirst.mockResolvedValue({ id: 'e1', encryptedPayload: 'x' });
    await expect(svc.add('acc', 'e1', body)).rejects.toThrow(ConflictException);
  });
  it('404s for a missing expense and a document of another expense', async () => {
    const { svc, prisma } = make();
    prisma.expense.findFirst.mockResolvedValueOnce(null);
    await expect(svc.list('acc', 'x')).rejects.toThrow(NotFoundException);
    prisma.expenseDocument.findFirst.mockResolvedValue(null);
    await expect(svc.get('acc', 'e1', 'dX')).rejects.toThrow(NotFoundException);
    expect(prisma.expenseDocument.findFirst.mock.calls[0][0].where).toEqual({ id: 'dX', expenseId: 'e1' });
  });
});
