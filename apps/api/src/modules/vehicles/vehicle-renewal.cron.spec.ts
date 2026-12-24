import { VehicleRenewalCron } from './vehicle-renewal.cron';

const DAY = 86_400_000;
const inDays = (n: number) => new Date(Math.floor(Date.now() / DAY) * DAY + n * DAY);

function run(policies: unknown[]) {
  const vehicle = {
    id: 'v1',
    accountId: 'a1',
    userId: 'u1',
    name: 'Golf',
    nextInsuranceDate: inDays(14),
    nextInspectionDate: inDays(14),
    nextServiceDate: null,
    nextServiceOdometer: null,
    serviceIntervalKm: null,
    lastServiceKm: null,
    serviceOdometerNudgedFor: null,
    policies,
  };
  const prisma: any = {
    vehicle: { findMany: jest.fn().mockResolvedValueOnce([vehicle]).mockResolvedValue([]) },
    fuelLog: { groupBy: jest.fn().mockResolvedValue([]), findMany: jest.fn().mockResolvedValue([]) },
  };
  const notifications: any = { sendToUser: jest.fn().mockResolvedValue(undefined) };
  const cron = new VehicleRenewalCron(prisma, notifications);
  return cron.run().then(() => notifications.sendToUser.mock.calls.map((c: any[]) => c[3].renewalKind));
}

const policy = (over: Record<string, unknown> = {}) => ({
  accountId: 'a1',
  policyType: 'car',
  policyRenewalDate: null,
  billingCycle: 'yearly',
  nextRenewalDate: inDays(30),
  ...over,
});

describe('VehicleRenewalCron with a linked policy', () => {
  it('leaves the insurance reminder to the policy, keeping the others', async () => {
    expect(await run([policy()])).toEqual(['inspection']);
  });

  it('keeps reminding when there is no policy, or the policy has no renewal date', async () => {
    expect(await run([])).toEqual(['insurance', 'inspection']);
    expect(await run([policy({ billingCycle: 'monthly' })])).toEqual(['insurance', 'inspection']);
  });
});
