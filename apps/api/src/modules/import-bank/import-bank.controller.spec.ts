import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ThrottlerGuard } from '@nestjs/throttler';
import { ImportBankController } from './import-bank.controller';

describe('ImportBankController', () => {
  const service: any = {
    parsePreview: jest.fn().mockResolvedValue({ status: 'parsed' }),
  };
  const mapping: any = {};
  const aiPreview: any = {
    grantAiConsent: jest.fn().mockResolvedValue({ ok: true }),
  };
  const suggestions: any = { attach: jest.fn((_account, _user, preview) => Promise.resolve(preview)) };
  const controller = new ImportBankController(service, mapping, aiPreview, suggestions);
  const req: any = { accountId: 'acc', accountRole: 'owner', user: { id: 'user' } };
  const file: any = { buffer: Buffer.from('x') };

  beforeEach(() => jest.clearAllMocks());

  // `useAi` was removed: a viewer can call preview (no ViewerBlockGuard), so
  // preview must never be able to grant AI-import consent — only the
  // dedicated, ViewerBlockGuard-protected POST /import/bank/ai-consent does.
  it('never forwards a useAi flag to the service', async () => {
    await controller.preview(req, file, {} as any);
    const opts = service.parsePreview.mock.calls[0][3];
    expect(opts).not.toHaveProperty('useAi');
  });

  // Sentry AI-BUDGET-V: a multipart body with no file part reached
  // `file.buffer` and crashed with a TypeError 500.
  it('answers 400, not a TypeError, when no file part was uploaded', async () => {
    await expect(controller.preview(req, undefined, {} as any)).rejects.toThrow('No file uploaded');
    expect(service.parsePreview).not.toHaveBeenCalled();
  });

  it('records consent on the dedicated endpoint', async () => {
    await expect(controller.aiConsent(req)).resolves.toEqual({ ok: true });
    expect(aiPreview.grantAiConsent).toHaveBeenCalledWith('acc');
  });

  it.each([
    ['secret', 'secret'],
    ['', undefined],
    ['x'.repeat(129), undefined],
    [['a'], undefined],
  ])('forwards the PDF password %p as %p', async (sent, forwarded) => {
    await controller.preview(req, file, { password: sent } as any);
    expect(service.parsePreview.mock.calls[0][3].password).toBe(forwarded);
  });
});

describe('ImportBankController.requestBank', () => {
  it('is throttled, and stays open to viewers', () => {
    const guards = Reflect.getMetadata(GUARDS_METADATA, ImportBankController.prototype.requestBank) as unknown[];
    expect(guards).toEqual([ThrottlerGuard]);
    expect(Reflect.getMetadata('THROTTLER:LIMITdefault', ImportBankController.prototype.requestBank)).toBe(5);
  });
});
