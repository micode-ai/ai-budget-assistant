import { ChartSenderRegistry, pickerButtons, type ChartSender } from './chart-sender.registry';

const sender = (channel: ChartSender['channel']): ChartSender => ({
  channel,
  sendChart: jest.fn(),
  sendText: jest.fn(),
});

describe('ChartSenderRegistry', () => {
  it('returns the registered sender per channel and undefined otherwise', () => {
    const reg = new ChartSenderRegistry();
    const tg = sender('telegram');
    reg.register(tg);
    expect(reg.get('telegram')).toBe(tg);
    expect(reg.get('slack')).toBeUndefined();
  });
});

describe('pickerButtons', () => {
  const current = { type: 'spending_period', period: 'this_month' } as const;

  it('row 1 has the five types, row 2 the four preset periods, with typeIdx:periodIdx ids', () => {
    const rows = pickerButtons('en', current, 'pro');
    expect(rows).toHaveLength(2);
    expect(rows[0].map((b) => b.id)).toEqual(['0:1', '1:1', '2:1', '3:1', '4:1']);
    expect(rows[1].map((b) => b.id)).toEqual(['0:0', '0:1', '0:2', '0:3']);
    for (const b of rows.flat()) expect(Buffer.byteLength(`st:${b.id}`)).toBeLessThanOrEqual(64);
  });

  it('marks Pro chart types with a lock for free users only', () => {
    const free = pickerButtons('en', current, 'free')[0];
    expect(free.map((b) => b.label.includes('🔒'))).toEqual([false, true, false, true, true]);
    expect(pickerButtons('en', current, 'pro')[0].some((b) => b.label.includes('🔒'))).toBe(false);
    expect(pickerButtons('en', current, 'business')[0].some((b) => b.label.includes('🔒'))).toBe(
      false
    );
  });

  it('highlights the current type and period', () => {
    const rows = pickerButtons('en', { type: 'by_category', period: 'last_month' }, 'pro');
    expect(rows[0][2].label.startsWith('✓')).toBe(true);
    expect(rows[1][2].label.startsWith('✓')).toBe(true);
    expect(rows[0][0].label.startsWith('✓')).toBe(false);
  });
});
