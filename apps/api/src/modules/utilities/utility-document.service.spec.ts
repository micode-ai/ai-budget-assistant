import { BadGatewayException, BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import * as privacy from '../../common/privacy/privacy-context';
import { UtilityDocumentService } from './utility-document.service';

const create = jest.fn();
jest.mock('openai', () => ({
  __esModule: true,
  default: class {
    chat = { completions: { create: (...a: unknown[]) => create(...a) } };
  },
}));

const PDF = { name: 'bill.pdf', mimeType: 'application/pdf', dataBase64: Buffer.from('%PDF').toString('base64') };

describe('UtilityDocumentService', () => {
  const make = (over: { tier?: number; doc?: unknown; receipt?: unknown; text?: string } = {}) => {
    const prisma = {
      account: { findUnique: jest.fn().mockResolvedValue({ encryptionTier: over.tier ?? 0 }) },
      expenseDocument: { findFirst: jest.fn().mockResolvedValue(over.doc ?? null) },
      expense: { findFirst: jest.fn().mockResolvedValue(over.receipt ?? null) },
    };
    const pdf = {
      extractText: jest.fn().mockResolvedValue({ text: over.text ?? '', hasMeaningfulText: !!over.text }),
      renderToPngs: jest.fn().mockResolvedValue([Buffer.from('png')]),
    };
    return { prisma, pdf, svc: new UtilityDocumentService(prisma as never, pdf as never, { get: () => 'k' } as never) };
  };
  const sent = () => create.mock.calls[0][0].messages[1].content;

  beforeEach(() => {
    create.mockReset().mockResolvedValue({ choices: [{ message: { content: '{"type":"bill","consumption":85}' } }] });
  });
  afterEach(() => jest.restoreAllMocks());

  it('sends a text PDF as text and a scan as pictures', async () => {
    await expect(make({ text: 'Bill 85 kWh' }).svc.read('a1', PDF)).resolves.toMatchObject({ type: 'bill', consumption: 85 });
    expect(sent()).toEqual([{ type: 'text', text: 'Bill 85 kWh' }]);
    create.mockClear();
    await make().svc.read('a1', PDF);
    expect(sent()[0].type).toBe('image_url');
  });

  it('looks an attached document up inside the account only', async () => {
    const { prisma, svc } = make();
    await expect(svc.read('a1', { expenseId: 'e1', documentId: 'd1' })).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.expenseDocument.findFirst.mock.calls[0][0].where).toMatchObject({ id: 'd1', expense: { accountId: 'a1', isDeleted: false } });
    await expect(svc.read('a1', { documentId: 'd1' })).rejects.toBeInstanceOf(BadRequestException);
    expect(create).not.toHaveBeenCalled();
  });

  it("never sends another member's private document or an encrypted account's file", async () => {
    jest.spyOn(privacy, 'currentActorId').mockReturnValue('me');
    const doc = { mimeType: 'image/png', data: Buffer.from('x'), expense: { isPrivate: true, userId: 'other' } };
    await expect(make({ doc }).svc.read('a1', { expenseId: 'e1', documentId: 'd1' })).rejects.toBeInstanceOf(ForbiddenException);
    await expect(make({ tier: 2 }).svc.read('a1', PDF)).rejects.toBeInstanceOf(ConflictException);
    expect(create).not.toHaveBeenCalled();
  });

  it('reads every photo of the saved receipt, inside the account and not another member’s private one', async () => {
    jest.spyOn(privacy, 'currentActorId').mockReturnValue('me');
    const receipt = {
      isPrivate: false, userId: 'other', receiptImage: Buffer.from('1'), receiptMimeType: 'image/jpeg',
      receiptParts: [{ image: Buffer.from('2'), mimeType: 'image/png' }],
    };
    const { prisma, svc } = make({ receipt });
    await svc.read('a1', { expenseId: 'e1', receipt: true });
    expect(prisma.expense.findFirst.mock.calls[0][0].where).toMatchObject({ accountId: 'a1', isDeleted: false });
    expect(sent().map((c: { type: string }) => c.type)).toEqual(['image_url', 'image_url']);
    await expect(make().svc.read('a1', { expenseId: 'e1', receipt: true })).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      make({ receipt: { ...receipt, isPrivate: true } }).svc.read('a1', { expenseId: 'e1', receipt: true }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('hides a model failure behind a stable code', async () => {
    create.mockRejectedValue(new Error('secret detail'));
    await expect(make({ text: 'x' }).svc.read('a1', PDF)).rejects.toEqual(new BadGatewayException('document_unreadable'));
  });
});
