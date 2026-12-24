import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { IncomeDocumentsService } from './income-documents.service';

const body = { name: 'payslip.pdf', mimeType: 'application/pdf', dataBase64: Buffer.alloc(5, 1).toString('base64') };

describe('IncomeDocumentsService', () => {
  const make = () => {
    const prisma: any = {
      income: {
        // The row belongs to u1: a query narrowed to another user finds nothing.
        findFirst: jest.fn(({ where }: any) =>
          Promise.resolve(!where.userId || where.userId === 'u1' ? { id: 'i1', encryptedPayload: null } : null),
        ),
        findMany: jest.fn().mockResolvedValue([{ id: 'i1', clientId: 'c1' }]),
      },
      incomeDocument: {
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn().mockResolvedValue({ id: 'd1', name: 'payslip.pdf', mimeType: 'application/pdf', sizeBytes: 5, createdAt: new Date(0) }),
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    return { prisma, svc: new IncomeDocumentsService(prisma) };
  };

  it('scopes the income lookup by account and writes the resolved id', async () => {
    const { svc, prisma } = make();
    await svc.add('acc', 'u1', 'c1', body);
    expect(prisma.income.findFirst.mock.calls[0][0].where.accountId).toBe('acc');
    expect(prisma.incomeDocument.create.mock.calls[0][0].data.incomeId).toBe('i1');
  });

  it('refuses every operation to a member who did not add the income', async () => {
    const { svc, prisma } = make();
    await expect(svc.list('acc', 'u2', 'i1')).rejects.toThrow(ForbiddenException);
    await expect(svc.add('acc', 'u2', 'i1', body)).rejects.toThrow(ForbiddenException);
    await expect(svc.get('acc', 'u2', 'i1', 'd1')).rejects.toThrow(ForbiddenException);
    await expect(svc.remove('acc', 'u2', 'i1', 'd1')).rejects.toThrow(ForbiddenException);
    expect(prisma.incomeDocument.create).not.toHaveBeenCalled();
    expect(prisma.incomeDocument.deleteMany).not.toHaveBeenCalled();
  });

  it('stops at the limit and refuses encrypted incomes', async () => {
    const { svc, prisma } = make();
    prisma.incomeDocument.count.mockResolvedValue(3);
    await expect(svc.add('acc', 'u1', 'i1', body)).rejects.toThrow('documents_limit');
    prisma.income.findFirst.mockResolvedValue({ id: 'i1', encryptedPayload: 'x' });
    await expect(svc.add('acc', 'u1', 'i1', body)).rejects.toThrow('documents_encrypted');
  });

  it('404s for a missing income and a document of another income', async () => {
    const { svc, prisma } = make();
    await expect(svc.get('acc', 'u1', 'i1', 'dX')).rejects.toThrow(NotFoundException);
    expect(prisma.incomeDocument.findFirst.mock.calls[0][0].where).toEqual({ id: 'dX', incomeId: 'i1' });
    prisma.income.findFirst.mockResolvedValue(null);
    await expect(svc.list('acc', 'u1', 'x')).rejects.toThrow(NotFoundException);
  });

  it('marks only the caller own incomes, under both ids', async () => {
    const { svc, prisma } = make();
    await expect(svc.marks('acc', 'u1')).resolves.toEqual({ incomeIds: ['i1', 'c1'] });
    expect(prisma.income.findMany.mock.calls[0][0].where).toMatchObject({ accountId: 'acc', userId: 'u1' });
  });
});
