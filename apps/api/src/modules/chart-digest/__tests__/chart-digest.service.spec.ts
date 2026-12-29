import { ChartDigestCron } from '../chart-digest.cron';
import { ChartDigestService } from '../chart-digest.service';

const now = new Date('2026-12-07T08:10:00Z'); // Monday
const row = {
  id: 'd1',
  userId: 'u1',
  accountId: 'a1',
  channel: 'telegram',
  target: '42',
  chartType: 'spending_period',
  period: 'this_week',
  cadence: 'weekly',
  day: 1,
  hour: 8,
  lastSentAt: null,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  user: { timezone: 'UTC' },
};

function makeService(opts: { member?: unknown } = {}) {
  const prisma: any = {
    accountMember: {
      findFirst: jest.fn().mockResolvedValue('member' in opts ? opts.member : { id: 'm1' }),
    },
    user: { findUnique: jest.fn().mockResolvedValue({ language: 'en' }) },
    scheduledChartDigest: { update: jest.fn().mockResolvedValue({}) },
  };
  const charts: any = {
    getChart: jest.fn().mockResolvedValue({ ok: true, png: Buffer.from('x'), caption: 'c' }),
  };
  const sender = {
    sendChart: jest.fn().mockResolvedValue(undefined),
    sendText: jest.fn().mockResolvedValue(undefined),
  };
  const service = new ChartDigestService(prisma, charts, { get: () => sender } as any);
  return { service, prisma, charts, sender };
}

describe('ChartDigestService.runOne', () => {
  it('sends nothing to someone who is no longer a member of a live account', async () => {
    const { service, prisma, charts, sender } = makeService({ member: null });
    await expect(service.runOne(row, now)).resolves.toBe('refused');
    expect(prisma.accountMember.findFirst.mock.calls[0][0].where).toEqual({
      userId: 'u1',
      accountId: 'a1',
      account: { deletedAt: null, archivedAt: null },
    });
    expect(charts.getChart).not.toHaveBeenCalled();
    expect(sender.sendChart).not.toHaveBeenCalled();
    expect(sender.sendText).not.toHaveBeenCalled();
  });

  it('charts the finished week for a weekly schedule', async () => {
    const { service, charts } = makeService();
    await expect(service.runOne(row, now)).resolves.toBe('sent');
    expect(charts.getChart.mock.calls[0][2]).toEqual({ type: 'spending_period', period: 'last_week' });
  });

  it('does not ask for a retry when the upload timed out: it may have arrived', async () => {
    const { service, sender } = makeService();
    sender.sendChart.mockRejectedValue(new Error('Request timed out'));
    await expect(service.runOne(row, now)).resolves.toBe('sent');
  });

  it('reports a failed send, but not a delivered chart whose stamp failed', async () => {
    const a = makeService();
    a.sender.sendChart.mockRejectedValue(new Error('network'));
    await expect(a.service.runOne(row, now)).resolves.toBe('failed');

    const b = makeService();
    b.prisma.scheduledChartDigest.update.mockRejectedValue(new Error('db'));
    await expect(b.service.runOne(row, now)).resolves.toBe('sent');
  });
});

describe('ChartDigestCron', () => {
  it.each([
    ['failed', 1],
    ['sent', 0],
    ['refused', 0],
    ['window_closed', 0],
  ])('outcome %s releases the lock %i time(s)', async (outcome, released) => {
    const prisma: any = { scheduledChartDigest: { findMany: jest.fn().mockResolvedValueOnce([row]).mockResolvedValue([]) } };
    const cache: any = { setIfAbsent: jest.fn().mockResolvedValue(true), del: jest.fn().mockResolvedValue(undefined) };
    const cron = new ChartDigestCron(prisma, cache, { runOne: jest.fn().mockResolvedValue(outcome) } as any);
    await expect(cron.run(now)).resolves.toBe(1);
    expect(cache.del).toHaveBeenCalledTimes(released);
    if (released) expect(cache.del).toHaveBeenCalledWith(cache.setIfAbsent.mock.calls[0][0]);
  });
});
