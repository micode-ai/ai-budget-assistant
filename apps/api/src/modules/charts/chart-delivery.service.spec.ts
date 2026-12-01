import { ChartDeliveryService } from './chart-delivery.service';

function setup(outcome: any, opts: { throws?: boolean } = {}) {
  const sender = {
    channel: 'telegram',
    sendChart: jest.fn().mockResolvedValue(undefined),
    sendText: jest.fn().mockResolvedValue(undefined),
  };
  const registry: any = { get: jest.fn().mockReturnValue(sender) };
  const charts: any = {
    getChart: opts.throws
      ? jest.fn().mockRejectedValue(new Error('boom'))
      : jest.fn().mockResolvedValue(outcome),
  };
  const subs: any = { getOrCreateSubscription: jest.fn().mockResolvedValue({ tier: 'free' }) };
  const adhoc: any = {
    getPng: opts.throws
      ? jest.fn().mockRejectedValue(new Error('boom'))
      : jest.fn().mockResolvedValue(outcome),
  };
  const svc = new ChartDeliveryService(charts, registry, subs, adhoc);
  return { svc, sender, charts, adhoc };
}
const req = { type: 'by_category', period: 'this_month' } as const;

describe('ChartDeliveryService.deliver', () => {
  it('renders and sends the chart with picker buttons', async () => {
    const png = Buffer.from('x');
    const { svc, sender, charts } = setup({ ok: true, png, caption: 'cap' });
    await svc.deliver('telegram', '42', 'u1', 'a1', req, 'en');
    expect(charts.getChart).toHaveBeenCalledWith('u1', 'a1', req);
    expect(sender.sendChart).toHaveBeenCalledTimes(1);
    const args = sender.sendChart.mock.calls[0];
    expect(args.slice(0, 3)).toEqual(['42', png, 'cap']);
    expect(args[3]).toHaveLength(3);
    expect(sender.sendText).not.toHaveBeenCalled();
  });

  it('sends the refusal text instead of an image', async () => {
    const { svc, sender } = setup({ ok: false, refusal: 'tier_required' });
    await svc.deliver('telegram', '42', 'u1', 'a1', req, 'en');
    expect(sender.sendChart).not.toHaveBeenCalled();
    expect(sender.sendText).toHaveBeenCalledTimes(1);
  });

  it('a throw becomes the chartRenderFailed text, never propagates', async () => {
    const { svc, sender } = setup(null, { throws: true });
    await expect(svc.deliver('telegram', '42', 'u1', 'a1', req, 'en')).resolves.toBeUndefined();
    expect(sender.sendText).toHaveBeenCalledTimes(1);
    expect(sender.sendChart).not.toHaveBeenCalled();
  });
});

describe('ChartDeliveryService.deliverAdhoc', () => {
  const spec: any = { measure: 'expense', groupBy: 'category', period: 'this_month' };

  it('sends the png with no picker buttons', async () => {
    const png = Buffer.from('x');
    const { svc, sender, adhoc } = setup({ ok: true, png, caption: 'cap' });
    await svc.deliverAdhoc('telegram', '42', 'u1', 'a1', spec, 'en');
    expect(adhoc.getPng).toHaveBeenCalledWith('u1', 'a1', spec);
    expect(sender.sendChart).toHaveBeenCalledWith('42', png, 'cap', [], 'en');
    expect(sender.sendText).not.toHaveBeenCalled();
  });

  it('sends the refusal text for tier_required', async () => {
    const { svc, sender } = setup({ ok: false, refusal: 'tier_required' });
    await svc.deliverAdhoc('telegram', '42', 'u1', 'a1', spec, 'en');
    expect(sender.sendChart).not.toHaveBeenCalled();
    expect(sender.sendText).toHaveBeenCalledTimes(1);
  });

  it('a throw becomes chartRenderFailed, never propagates', async () => {
    const { svc, sender } = setup(null, { throws: true });
    await expect(svc.deliverAdhoc('telegram', '42', 'u1', 'a1', spec, 'en')).resolves.toBeUndefined();
    expect(sender.sendText).toHaveBeenCalledTimes(1);
    expect(sender.sendChart).not.toHaveBeenCalled();
  });

  it('needsClarification sends nothing', async () => {
    const { svc, sender } = setup({ ok: false, needsClarification: true, names: ['a', 'b'] });
    await svc.deliverAdhoc('telegram', '42', 'u1', 'a1', spec, 'en');
    expect(sender.sendChart).not.toHaveBeenCalled();
    expect(sender.sendText).not.toHaveBeenCalled();
  });
});
