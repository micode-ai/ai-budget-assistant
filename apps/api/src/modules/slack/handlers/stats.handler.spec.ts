import { ChartDeliveryService } from '../../charts/chart-delivery.service';
import { StatsHandler } from './stats.handler';
import { SlackChartSender } from '../charts/slack-chart.sender';
import { ChartSenderRegistry } from '../../charts/chart-sender.registry';
import { t } from '../helpers/i18n';
import { refusalMessage } from '../../../common/bot-i18n/shared-messages';

const png = Buffer.from('png');
const state: any = {
  userId: 'u1', accountId: 'a1', accountRole: 'viewer', language: 'en',
  slackUserId: 'U1', slackTeamId: 'T1', channel: 'D123',
};

function make(outcome: any = { ok: true, png, caption: 'cap' }, tier = 'free') {
  const charts = { getChart: jest.fn().mockResolvedValue(outcome) };
  const subs = { getOrCreateSubscription: jest.fn().mockResolvedValue({ tier }) };
  const client = {
    uploadFile: jest.fn().mockResolvedValue(undefined),
    sendButtons: jest.fn().mockResolvedValue('ts1'),
    sendText: jest.fn().mockResolvedValue(undefined),
  };
  const registry = new ChartSenderRegistry();
  registry.register(new SlackChartSender(registry, client as never));
  const handler = new StatsHandler(new ChartDeliveryService(charts as never, registry, subs as never), client as never);
  return { handler, charts, subs, client };
}

describe('Slack StatsHandler', () => {
  it('stats in a DM uploads chart.png with the caption, then sends the two-row picker', async () => {
    const { handler, charts, client } = make();
    const order: string[] = [];
    client.uploadFile.mockImplementation(async () => void order.push('upload'));
    client.sendButtons.mockImplementation(async () => (order.push('picker'), 'ts'));
    await handler.handle(state);
    expect(charts.getChart).toHaveBeenCalledWith('u1', 'a1', { type: 'spending_period', period: 'this_month' });
    expect(client.uploadFile).toHaveBeenCalledWith('T1', 'D123', png, 'chart.png', 'cap');
    expect(order).toEqual(['upload', 'picker']);
    const rows = client.sendButtons.mock.calls[0][3];
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveLength(4);
    expect(rows[1]).toHaveLength(3);
    expect(rows[2]).toHaveLength(4);
    expect(rows[0][2].id).toBe('st_2_1');
    expect(rows[1][2].id).toBe('st_6_1');
    expect(rows[2][3].id).toBe('st_0_3');
  });

  it('button st_0_2 renders spending_period / last_month', async () => {
    const { handler, charts } = make();
    await handler.handleCallback('0_2', state);
    expect(charts.getChart).toHaveBeenCalledWith('u1', 'a1', { type: 'spending_period', period: 'last_month' });
  });

  it('malformed callback is ignored', async () => {
    const { handler, charts, client } = make();
    await handler.handleCallback('9_9', state);
    await handler.handleCallback('zzz', state);
    expect(charts.getChart).not.toHaveBeenCalled();
    expect(client.sendText).not.toHaveBeenCalled();
  });

  it('stats in a channel replies DM-only and uploads nothing', async () => {
    const { handler, charts, client } = make();
    await handler.handle({ ...state, channel: 'C999' });
    expect(charts.getChart).not.toHaveBeenCalled();
    expect(client.uploadFile).not.toHaveBeenCalled();
    expect(client.sendText).toHaveBeenCalledWith('T1', 'C999', t('statsDmOnly', 'en'));
  });

  it('refusal sends text only', async () => {
    const refusal: any = { kind: 'tier', required: 'pro' };
    const { handler, client } = make({ ok: false, refusal });
    await handler.handle(state);
    expect(client.sendText).toHaveBeenCalledWith('T1', 'D123', refusalMessage(refusal, 'en'));
    expect(client.uploadFile).not.toHaveBeenCalled();
  });

  it('getChart throw replies chartRenderFailed', async () => {
    const { handler, charts, client } = make();
    charts.getChart.mockRejectedValue(new Error('boom'));
    await handler.handle(state);
    expect(client.sendText).toHaveBeenCalledWith('T1', 'D123', t('chartRenderFailed', 'en'));
  });

  it('upload failure replies chartRenderFailed and sends no picker', async () => {
    const { handler, client } = make();
    client.uploadFile.mockRejectedValue(new Error('missing_scope'));
    await handler.handle(state);
    expect(client.sendButtons).not.toHaveBeenCalled();
    expect(client.sendText).toHaveBeenCalledWith('T1', 'D123', t('chartRenderFailed', 'en'));
  });

  it('picker failure after the upload does not send chartRenderFailed', async () => {
    const { handler, client } = make();
    client.sendButtons.mockRejectedValue(new Error('down'));
    await handler.handle(state);
    expect(client.uploadFile).toHaveBeenCalled();
    expect(client.sendText).not.toHaveBeenCalled();
  });

  it('tier lookup failure still sends the chart', async () => {
    const { handler, subs, client } = make();
    subs.getOrCreateSubscription.mockRejectedValue(new Error('db'));
    await handler.handle(state);
    expect(client.uploadFile).toHaveBeenCalled();
    expect(client.sendText).not.toHaveBeenCalled();
  });
});
