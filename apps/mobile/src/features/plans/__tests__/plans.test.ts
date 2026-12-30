import { PLAN_FEATURES, yearlyDiscountPercent } from '../planFeatures';
import { openBilling } from '../openBilling';
import { showAlert } from '@/utils/alert';
import en from '@/i18n/locales/en';

jest.mock('@/i18n', () => ({ __esModule: true, default: { t: (k: string) => k } }));
jest.mock('@/utils/alert', () => ({ showAlert: jest.fn() }));

const price = (amount: number) => ({ amount, display: '', priceEnvKey: '' });

describe('yearlyDiscountPercent', () => {
  it('is computed per plan', () => {
    expect(yearlyDiscountPercent({ monthly: price(499), yearly: price(2999) })).toBe(50);
    expect(yearlyDiscountPercent({ monthly: price(1999), yearly: price(19188) })).toBe(20);
  });
  it('is null when there is no saving or no price', () => {
    expect(yearlyDiscountPercent({ monthly: price(100), yearly: price(1200) })).toBeNull();
    expect(yearlyDiscountPercent({ monthly: price(0), yearly: price(0) })).toBeNull();
  });
});

it('every listed feature has copy', () => {
  const copy = en.subscription.features as Record<string, string>;
  for (const f of [...PLAN_FEATURES.pro, ...PLAN_FEATURES.business]) expect(copy[f.key]).toBeTruthy();
});

describe('openBilling', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });
  it('returns what the opener returned', async () => {
    await expect(openBilling(async () => 'u', async (u) => `${u}!`)).resolves.toBe('u!');
    expect(showAlert).not.toHaveBeenCalled();
  });
  it('tells the user when the session or the page fails', async () => {
    const boom = async () => { throw new Error('x'); };
    await expect(openBilling(boom, async () => 1)).resolves.toBeNull();
    await expect(openBilling(async () => 'u', boom)).resolves.toBeNull();
    expect(showAlert).toHaveBeenCalledTimes(2);
  });
  it('explains a refused second subscription instead of blaming the connection', async () => {
    const refused = async () => { throw Object.assign(new Error('x'), { code: 'ALREADY_SUBSCRIBED' }); };
    await expect(openBilling(refused, async () => 1)).resolves.toBeNull();
    expect(showAlert).toHaveBeenCalledWith('subscription.alreadySubscribed', 'subscription.alreadySubscribedBody');
  });
});
