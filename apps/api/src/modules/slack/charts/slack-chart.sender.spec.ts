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
});
