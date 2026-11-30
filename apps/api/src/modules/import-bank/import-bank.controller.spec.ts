import { BadRequestException } from '@nestjs/common';
import { ImportBankController } from './import-bank.controller';

describe('ImportBankController', () => {
  const service: any = {
    parsePreview: jest.fn().mockResolvedValue({ status: 'parsed' }),
  };
  const mapping: any = {};
  const aiPreview: any = {
    grantAiConsent: jest.fn().mockResolvedValue({ ok: true }),
  };
  const controller = new ImportBankController(service, mapping, aiPreview);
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

  // The web build once sent the file as a stringified RN `{ uri, name, type }`
  // object, so multer saw no file and `file.buffer` threw — a 500 and a Sentry
  // event for what is a malformed request. It must be a 400 that reaches no service.
  it('rejects a preview with no file part as a 400', () => {
    expect(() => controller.preview(req, undefined, {} as any)).toThrow(BadRequestException);
    expect(service.parsePreview).not.toHaveBeenCalled();
  });

  it('records consent on the dedicated endpoint', async () => {
    await expect(controller.aiConsent(req)).resolves.toEqual({ ok: true });
    expect(aiPreview.grantAiConsent).toHaveBeenCalledWith('acc');
  });
});
