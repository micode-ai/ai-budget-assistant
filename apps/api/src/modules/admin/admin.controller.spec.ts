import { AdminController } from './admin.controller';

describe('AdminController investor metrics', () => {
  it('parses and clamps query params, delegates to the service', async () => {
    const investor = { getInvestorMetrics: jest.fn().mockResolvedValue({ ok: true }) } as any;
    const ctrl = new AdminController({} as any, {} as any, {} as any, {} as any, investor, {} as any, {} as any, {} as any);
    const res = await ctrl.getInvestorMetrics('99', '99', '99'); // over clamp
    expect(investor.getInvestorMetrics).toHaveBeenCalledWith({ months: 24, weeks: 26, activationDays: 30 });
    expect(res).toEqual({ ok: true });
  });

  it('applies defaults when params are missing', async () => {
    const investor = { getInvestorMetrics: jest.fn().mockResolvedValue({}) } as any;
    const ctrl = new AdminController({} as any, {} as any, {} as any, {} as any, investor, {} as any, {} as any, {} as any);
    await ctrl.getInvestorMetrics(undefined, undefined, undefined);
    expect(investor.getInvestorMetrics).toHaveBeenCalledWith({ months: 6, weeks: 12, activationDays: 3 });
  });
});

describe('AdminController activation report (ABA-731)', () => {
  const make = () => {
    const activation = { getReport: jest.fn().mockResolvedValue({ ok: true }) } as any;
    const ctrl = new AdminController({} as any, {} as any, {} as any, {} as any, {} as any, {} as any, activation, {} as any);
    return { ctrl, activation };
  };

  it('defaults to 26 weeks with internal accounts excluded', async () => {
    const { ctrl, activation } = make();
    await ctrl.getActivationReport(undefined, undefined);
    expect(activation.getReport).toHaveBeenCalledWith({ weeks: 26, includeInternal: false });
  });

  it('clamps weeks and only includes internal accounts on an explicit true', async () => {
    const { ctrl, activation } = make();
    await ctrl.getActivationReport('999', 'true');
    expect(activation.getReport).toHaveBeenLastCalledWith({ weeks: 104, includeInternal: true });
    await ctrl.getActivationReport('1', 'yes');
    expect(activation.getReport).toHaveBeenLastCalledWith({ weeks: 4, includeInternal: false });
  });
});

describe('AdminController user and config writes', () => {
  const req = { user: { id: 'admin-1' }, headers: {} } as any;
  const make = () => {
    const admin = { updateUser: jest.fn().mockResolvedValue({}), setConfig: jest.fn(), logAction: jest.fn() } as any;
    const ctrl = new AdminController(admin, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any);
    return { ctrl, admin };
  };

  it('passes on and logs only the editable user fields', async () => {
    const { ctrl, admin } = make();
    await ctrl.updateUser('u1', { isActive: false, passwordHash: 'x', email: 'evil@x.pl' } as any, req);
    expect(admin.updateUser).toHaveBeenCalledWith('u1', { isActive: false });
    expect(admin.logAction).toHaveBeenCalledWith('admin-1', 'user.update', 'user', 'u1', { isActive: false }, null);
  });

  it('writes a config change to the audit log', async () => {
    const { ctrl, admin } = make();
    await ctrl.setConfig({ key: 'familyFeedRetentionDays', value: '7' }, req);
    expect(admin.logAction).toHaveBeenCalledWith(
      'admin-1', 'config.update', 'config', 'familyFeedRetentionDays', { value: '7' }, null,
    );
  });
});
