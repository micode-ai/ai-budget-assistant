import { BadRequestException } from '@nestjs/common';
import { SyncController } from './sync.controller';

describe('GET /sync/pull', () => {
  const service = { pullChanges: jest.fn().mockResolvedValue({ changes: [] }) };
  const controller = new SyncController(service as never);
  const req = { accountId: 'a1', user: { id: 'u1' } } as never;

  it('answers an unreadable date with 400, not a database error', async () => {
    await expect(controller.pullChanges(req, 'yesterday')).rejects.toBeInstanceOf(BadRequestException);
    expect(service.pullChanges).not.toHaveBeenCalled();
  });

  it('passes a valid date on', async () => {
    await controller.pullChanges(req, '2026-12-01T00:00:00.000Z');
    expect(service.pullChanges).toHaveBeenCalledWith('a1', 'u1', new Date('2026-12-01T00:00:00.000Z'));
  });
});
