import { AdminGateway } from './admin.gateway';

function setup(sockets: number) {
  const room = { fetchSockets: jest.fn().mockResolvedValue(Array(sockets).fill({})), emit: jest.fn() };
  const admin = { getSystemHealth: jest.fn().mockResolvedValue({}) };
  const analytics = { getAnalyticsOverview: jest.fn().mockResolvedValue({ mrr: 1 }) };
  const gateway = new AdminGateway(admin as never, analytics as never, {} as never, {} as never, {} as never);
  gateway.server = { in: () => room } as never;
  return { gateway, room, analytics };
}

describe('AdminGateway', () => {
  it('computes no stats while nobody watches', async () => {
    const { gateway, room, analytics } = setup(0);
    await gateway.broadcastLiveStats();
    expect(analytics.getAnalyticsOverview).not.toHaveBeenCalled();
    expect(room.emit).not.toHaveBeenCalled();
  });

  it('sends them to an open dashboard', async () => {
    const { gateway, room } = setup(1);
    await gateway.broadcastLiveStats();
    expect(room.emit).toHaveBeenCalledWith('admin:stats', expect.objectContaining({ mrr: 1 }));
  });

  it('does not let a socket subscribe before its token is checked', () => {
    const { gateway } = setup(0);
    const client = { data: {} as Record<string, unknown>, join: jest.fn() };
    gateway.handleSubscribe(client as never, undefined);
    expect(client.join).not.toHaveBeenCalled();
    client.data.isAdmin = true;
    gateway.handleSubscribe(client as never, undefined);
    expect(client.join).toHaveBeenCalledWith('admin');
  });
});
