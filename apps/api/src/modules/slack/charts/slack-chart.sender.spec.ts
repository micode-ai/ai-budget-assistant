import { SlackChartSender } from './slack-chart.sender';
import { pickerButtons } from '../../charts/chart-sender.registry';

describe('SlackChartSender.sendChart', () => {
  const setup = () => {
    const client = {
      uploadFile: jest.fn().mockResolvedValue(undefined),
      sendButtons: jest.fn().mockResolvedValue(undefined),
    };
    const sender = new SlackChartSender({ register: jest.fn() } as any, client as any);
    return { client, sender };
  };

  it('an ad-hoc chart (empty buttons) uploads the image and posts no picker', async () => {
    const { client, sender } = setup();
    await sender.sendChart('T1:C1', Buffer.from('x'), 'cap', [], 'en');
    expect(client.uploadFile).toHaveBeenCalledWith('T1', 'C1', expect.any(Buffer), 'chart.png', 'cap');
    expect(client.sendButtons).not.toHaveBeenCalled();
  });

  it('a stats chart posts the picker after the image', async () => {
    const { client, sender } = setup();
    const buttons = pickerButtons('en', { type: 'spending_period', period: 'this_month' }, 'free');
    await sender.sendChart('T1:C1', Buffer.from('x'), 'cap', buttons, 'en');
    expect(client.sendButtons).toHaveBeenCalledTimes(1);
    expect(client.sendButtons.mock.calls[0].slice(0, 2)).toEqual(['T1', 'C1']);
  });

  it('an ad-hoc chart with alternatives posts cha_<id> buttons, text cut to 75', async () => {
    const { client, sender } = setup();
    const long = 'Show as category «' + 'x'.repeat(100) + '»';
    await sender.sendChart(
      'T1:D1',
      Buffer.from('x'),
      'cap',
      [[{ id: 'abcd1234', label: 'Show as tag «a»', kind: 'alt' }], [{ id: 'abcd5678', label: long, kind: 'alt' }]],
      'en'
    );
    expect(client.sendButtons).toHaveBeenCalledTimes(1);
    // No "Charts" heading: the body is the full labels.
    expect(client.sendButtons.mock.calls[0][2]).toBe(`Show as tag «a»\n${long}`);
    const rows = client.sendButtons.mock.calls[0][3];
    expect(rows[0]).toEqual([{ id: 'cha_abcd1234', title: 'Show as tag «a»' }]);
    expect(rows[1][0].id).toBe('cha_abcd5678');
    expect(Array.from(rows[1][0].title as string)).toHaveLength(75);
    expect((rows[1][0].title as string).endsWith('…')).toBe(true);
  });

  it('alternatives are posted only in a DM: a channel (id not starting with D) gets the image alone', async () => {
    const { client, sender } = setup();
    const alt = [[{ id: 'abcd1234', label: 'Show as tag «a»', kind: 'alt' as const }]];
    await sender.sendChart('T1:C1', Buffer.from('x'), 'cap', alt, 'en');
    await sender.sendChart('T1:G1', Buffer.from('x'), 'cap', alt, 'en');
    expect(client.uploadFile).toHaveBeenCalledTimes(2);
    expect(client.sendButtons).not.toHaveBeenCalled();
  });
});
