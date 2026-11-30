import { BadRequestException } from '@nestjs/common';
import { ImportWiseController } from './import-wise.controller';

describe('ImportWiseController', () => {
  const service: any = { parsePreview: jest.fn().mockResolvedValue({ rows: [] }) };
  const controller = new ImportWiseController(service);
  const req: any = { accountId: 'acc', accountRole: 'owner', user: { id: 'user' } };

  beforeEach(() => jest.clearAllMocks());

  // A request with no file part (what the web build sent before the multipart
  // fix) must be a 400, not a `file.buffer` TypeError reported as a 500.
  it('rejects a preview with no file part as a 400', () => {
    expect(() => controller.preview(req, undefined)).toThrow(BadRequestException);
    expect(service.parsePreview).not.toHaveBeenCalled();
  });

  it('passes the uploaded buffer to the service', async () => {
    const buffer = Buffer.from('csv');
    await controller.preview(req, { buffer } as any);
    expect(service.parsePreview).toHaveBeenCalledWith('acc', 'user', buffer);
  });
});
