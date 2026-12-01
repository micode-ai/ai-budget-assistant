import { WhatsAppChartSender } from './whatsapp-chart.sender';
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
