import { Logger } from '@nestjs/common';
import { resolvePickerTier } from './picker-tier';

const subs = (impl: jest.Mock) => ({ getOrCreateSubscription: impl }) as never;

describe('resolvePickerTier', () => {
  it('returns pro', async () => {
    const logger = new Logger('x');
    await expect(
      resolvePickerTier(subs(jest.fn().mockResolvedValue({ tier: 'pro' })), 'u', logger)
    ).resolves.toBe('pro');
  });
  it('returns business', async () => {
    const logger = new Logger('x');
    await expect(
      resolvePickerTier(subs(jest.fn().mockResolvedValue({ tier: 'business' })), 'u', logger)
    ).resolves.toBe('business');
  });
  it('maps anything else to free', async () => {
    const logger = new Logger('x');
    await expect(
      resolvePickerTier(subs(jest.fn().mockResolvedValue({ tier: 'free' })), 'u', logger)
    ).resolves.toBe('free');
  });
  it('rejecting lookup falls back to free and warns', async () => {
    const logger = new Logger('x');
    const warn = jest.spyOn(logger, 'warn').mockImplementation(() => undefined);
    await expect(
      resolvePickerTier(subs(jest.fn().mockRejectedValue(new Error('db'))), 'u', logger)
    ).resolves.toBe('free');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('tier lookup failed'));
  });
});
