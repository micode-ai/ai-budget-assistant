import { WhatsAppChartSender, waAltTitle } from './whatsapp-chart.sender';
import { pickerButtons } from '../../charts/chart-sender.registry';

describe('WhatsAppChartSender picker lists', () => {
  it('sends one type list with the current group 5 rows plus 2 other-group rows (limit 10) and a period list with 4', async () => {
    const client = {
      uploadMedia: jest.fn().mockResolvedValue('m1'),
      sendImage: jest.fn().mockResolvedValue(undefined),
      sendList: jest.fn().mockResolvedValue(undefined),
    };
    const sender = new WhatsAppChartSender({ register: jest.fn() } as any, client as any);
    const buttons = pickerButtons('ru', { type: 'spending_period', period: 'this_month' }, 'free');
    await sender.sendChart('t', Buffer.from('x'), 'cap', buttons, 'ru');
    expect(client.sendList).toHaveBeenCalledTimes(2);
    const typeRows = client.sendList.mock.calls[0][3];
    const periodRows = client.sendList.mock.calls[1][3];
    expect(typeRows).toHaveLength(7);
    expect(typeRows.length).toBeLessThanOrEqual(10);
    expect(periodRows).toHaveLength(4);
    expect(typeRows[2].id).toBe('st--t--6--1');
    expect(typeRows[2].title).toContain('🔒');
    expect(typeRows[5].id).toBe('sg--1--0--1');
    for (const r of typeRows) expect(Array.from(r.title).length).toBeLessThanOrEqual(24);
  });

  it('an ad-hoc chart (empty buttons) sends the image and no picker list', async () => {
    const client = {
      uploadMedia: jest.fn().mockResolvedValue('m1'),
      sendImage: jest.fn().mockResolvedValue(undefined),
      sendList: jest.fn().mockResolvedValue(undefined),
    };
    const sender = new WhatsAppChartSender({ register: jest.fn() } as any, client as any);
    await sender.sendChart('t', Buffer.from('x'), 'cap', [], 'en');
    expect(client.sendImage).toHaveBeenCalledWith('t', 'm1', 'cap');
    expect(client.sendList).not.toHaveBeenCalled();
  });
});

describe('WhatsAppChartSender ad-hoc alternatives', () => {
  function make() {
    const client = {
      uploadMedia: jest.fn().mockResolvedValue('m1'),
      sendImage: jest.fn().mockResolvedValue(undefined),
      sendList: jest.fn().mockResolvedValue(undefined),
      sendButtons: jest.fn().mockResolvedValue(undefined),
    };
    return { client, sender: new WhatsAppChartSender({ register: jest.fn() } as any, client as any) };
  }

  it('sends reply buttons cha--<id> after the image, title «name» (kind) within 20, full labels in the body', async () => {
    const { client, sender } = make();
    const label = 'Show as category «Ремонт квартиры»';
    const short = { name: 'Ремонт квартиры', kind: 'category' };
    await sender.sendChart('t', Buffer.from('x'), 'cap', [[{ id: 'abcd1234', label, kind: 'alt', short }]], 'en');
    expect(client.sendImage).toHaveBeenCalledTimes(1);
    expect(client.sendList).not.toHaveBeenCalled();
    const [to, body, buttons] = client.sendButtons.mock.calls[0];
    expect(to).toBe('t');
    expect(body).toBe(label);
    expect(buttons).toEqual([{ id: 'cha--abcd1234', title: '«Ремонт…» (category)' }]);
    expect(Array.from(buttons[0].title as string).length).toBeLessThanOrEqual(20);
  });

  it('a short name keeps the whole title; a kind too long for any name cuts the whole title', () => {
    expect(waAltTitle({ id: 'x', label: 'L', kind: 'alt', short: { name: 'Дом', kind: 'tag' } })).toBe('«Дом» (tag)');
    const t = waAltTitle({ id: 'x', label: 'L', kind: 'alt', short: { name: 'Ремонт', kind: 'búsqueda de texto' } });
    expect(Array.from(t)).toHaveLength(20);
    expect(t.startsWith('«Ремонт» (')).toBe(true);
    expect(t.endsWith('…')).toBe(true);
  });

  it('at most 3 buttons', async () => {
    const { client, sender } = make();
    const rows = ['a', 'b', 'c', 'd'].map((x, i) => [{ id: `0000000${i}`, label: x, kind: 'alt' as const }]);
    await sender.sendChart('t', Buffer.from('x'), 'cap', rows, 'en');
    expect(client.sendButtons.mock.calls[0][2]).toHaveLength(3);
  });

  it('a failed button message does not fail the chart', async () => {
    const { client, sender } = make();
    client.sendButtons.mockRejectedValue(new Error('meta'));
    await expect(
      sender.sendChart('t', Buffer.from('x'), 'cap', [[{ id: 'abcd1234', label: 'x', kind: 'alt' }]], 'en')
    ).resolves.toBeUndefined();
  });
});
