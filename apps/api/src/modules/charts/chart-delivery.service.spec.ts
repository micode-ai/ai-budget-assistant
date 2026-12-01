import { ChartDeliveryService } from './chart-delivery.service';

function setup(outcome: any, opts: { throws?: boolean; loaded?: any } = {}) {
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
  let n = 0;
  const alternatives: any = {
    store: jest.fn(async () => `0000000${++n}`),
    load: jest.fn().mockResolvedValue(opts.loaded ?? null),
  };
  const svc = new ChartDeliveryService(charts, registry, subs, adhoc, alternatives);
  return { svc, sender, charts, adhoc, alternatives };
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
    const { svc, sender, adhoc } = setup({ ok: true, png, caption: 'cap', alternatives: [] });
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

describe('ChartDeliveryService adhoc alternatives', () => {
  const spec: any = { measure: 'expense', subject: 'ремонт', subjectKind: 'auto', groupBy: 'category', form: 'pie', period: 'this_month' };

  it('stores one redraw per alternative and sends one button row each', async () => {
    const png = Buffer.from('x');
    const alts = [
      { kind: 'category', name: 'Ремонт' },
      { kind: 'tag', name: 'ремонт' },
    ];
    const { svc, sender, alternatives } = setup({ ok: true, png, caption: 'cap', alternatives: alts });
    await svc.deliverAdhoc('telegram', '42', 'u1', 'a1', spec, 'en');
    expect(alternatives.store).toHaveBeenCalledWith('u1', 'a1', spec, alts[0]);
    expect(alternatives.store).toHaveBeenCalledWith('u1', 'a1', spec, alts[1]);
    expect(sender.sendChart.mock.calls[0][3]).toEqual([
      [{ id: '00000001', label: 'Show as category «Ремонт»', kind: 'alt', short: { name: 'Ремонт', kind: 'category' } }],
      [{ id: '00000002', label: 'Show as tag «ремонт»', kind: 'alt', short: { name: 'ремонт', kind: 'tag' } }],
    ]);
  });

  it('labels the button in the user language', async () => {
    const { svc, sender } = setup({ ok: true, png: Buffer.from('x'), caption: 'c', alternatives: [{ kind: 'category', name: 'Ремонт' }] });
    await svc.deliverAdhoc('telegram', '42', 'u1', 'a1', spec, 'ru');
    expect(sender.sendChart.mock.calls[0][3][0][0].label).toBe('Показать как категорию «Ремонт»');
  });

  it('a failed store drops that button, not the chart', async () => {
    const { svc, sender, alternatives } = setup({ ok: true, png: Buffer.from('x'), caption: 'c', alternatives: [{ kind: 'category', name: 'R' }] });
    alternatives.store.mockRejectedValueOnce(new Error('redis'));
    await svc.deliverAdhoc('telegram', '42', 'u1', 'a1', spec, 'en');
    expect(sender.sendChart).toHaveBeenCalledTimes(1);
    expect(sender.sendChart.mock.calls[0][3]).toEqual([]);
  });

  it('a tap redraws the stored spec on the stored account through getPng', async () => {
    const forced = { ...spec, subject: 'Ремонт', subjectKind: 'category' };
    const png = Buffer.from('x');
    const { svc, sender, adhoc, alternatives } = setup(
      { ok: true, png, caption: 'cap', alternatives: [] },
      { loaded: { accountId: 'a9', spec: forced } }
    );
    await svc.deliverAlternative('telegram', '42', 'abcd1234', 'u1', 'en');
    expect(alternatives.load).toHaveBeenCalledWith('abcd1234', 'u1');
    expect(adhoc.getPng).toHaveBeenCalledWith('u1', 'a9', forced);
    expect(sender.sendChart).toHaveBeenCalledWith('42', png, 'cap', [], 'en');
  });

  it('a redraw that comes back ambiguous answers with adhocAltAmbiguous, never silence', async () => {
    const forced = { ...spec, subject: 'Ремонт', subjectKind: 'category' };
    const { svc, sender, adhoc } = setup(
      { ok: false, needsClarification: true, names: ['Ремонт', 'Ремонт'] },
      { loaded: { accountId: 'a9', spec: forced } }
    );
    await svc.deliverAlternative('telegram', '42', 'abcd1234abcd1234', 'u1', 'en');
    expect(adhoc.getPng).toHaveBeenCalledWith('u1', 'a9', forced);
    expect(sender.sendChart).not.toHaveBeenCalled();
    expect(sender.sendText).toHaveBeenCalledWith('42', expect.stringContaining('Several matches'));
  });

  it('an expired or foreign id answers with the expired text and draws nothing', async () => {
    const { svc, sender, adhoc } = setup({ ok: true, png: Buffer.from('x'), caption: 'c', alternatives: [] });
    await svc.deliverAlternative('telegram', '42', 'abcd1234', 'u2', 'en');
    expect(adhoc.getPng).not.toHaveBeenCalled();
    expect(sender.sendChart).not.toHaveBeenCalled();
    expect(sender.sendText).toHaveBeenCalledWith('42', expect.stringContaining('expired'));
  });

  it('a load error is treated as expired, never thrown', async () => {
    const { svc, sender, adhoc, alternatives } = setup({ ok: true, png: Buffer.from('x'), caption: 'c', alternatives: [] });
    alternatives.load.mockRejectedValueOnce(new Error('db'));
    await expect(svc.deliverAlternative('telegram', '42', 'abcd1234', 'u1', 'en')).resolves.toBeUndefined();
    expect(adhoc.getPng).not.toHaveBeenCalled();
    expect(sender.sendText).toHaveBeenCalledTimes(1);
  });
});
