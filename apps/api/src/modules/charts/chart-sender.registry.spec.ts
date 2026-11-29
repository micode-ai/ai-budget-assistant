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

  it('types in two rows (4 + 3), then the four preset periods, with typeIdx:periodIdx ids', () => {
    const rows = pickerButtons('en', current, 'pro');
    expect(rows).toHaveLength(3);
    expect(rows[0].map((b) => b.id)).toEqual(['0:1', '1:1', '2:1', '3:1']);
    expect(rows[1].map((b) => b.id)).toEqual(['4:1', '5:1', '6:1']);
    expect(rows[2].map((b) => b.id)).toEqual(['0:0', '0:1', '0:2', '0:3']);
    for (const b of rows.flat()) expect(Buffer.byteLength(`st:${b.id}`)).toBeLessThanOrEqual(64);
  });

  it('marks Pro chart types with a lock for free users only', () => {
    const free = pickerButtons('en', current, 'free').slice(0, 2).flat();
    expect(free.map((b) => b.label.includes('🔒'))).toEqual([
      false, true, false, true, true, true, true,
    ]);
    for (const tier of ['pro', 'business'] as const) {
      expect(
        pickerButtons('en', current, tier).slice(0, 2).flat().some((b) => b.label.includes('🔒'))
      ).toBe(false);
    }
  });

  it('highlights the current type and period', () => {
    const rows = pickerButtons('en', { type: 'by_category', period: 'last_month' }, 'pro');
    expect(rows[0][2].label.startsWith('✓')).toBe(true);
    expect(rows[2][2].label.startsWith('✓')).toBe(true);
    expect(rows[0][0].label.startsWith('✓')).toBe(false);
  });

  it('highlights the new types in the second row', () => {
    const rows = pickerButtons('en', { type: 'top_merchants', period: 'this_month' }, 'pro');
    expect(rows[1][2].label.startsWith('✓')).toBe(true);
  });

  it('every type label fits the WhatsApp 24-char row title with both prefixes, in every locale', () => {
    for (const lang of ['en', 'ru', 'ua', 'de', 'es', 'fr', 'pl', 'be', 'nl', 'pt', 'br']) {
      const types = pickerButtons(lang, current, 'free').slice(0, 2).flat();
      expect(types).toHaveLength(7);
      for (const b of types) {
        expect(Array.from(`✓ 🔒 ${b.label.replace(/^(✓ )?(🔒 )?/, '')}`).length).toBeLessThanOrEqual(24);
      }
    }
  });
});
