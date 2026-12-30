import React from 'react';
import { Platform } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { canPurchaseHere, planReturnUrl, waitForPaidPlan } from '../purchasePlatform';
import { Paywall } from '@/components/Paywall';
import en from '@/i18n/locales/en';

const mockPrice = (display: string) => ({ amount: 100, display, priceEnvKey: display });
const mockState = {
  isLoading: false,
  createCheckout: jest.fn(),
  loadPlans: jest.fn(),
  plans: [{ tier: 'pro', name: 'Pro', monthly: mockPrice('MONTHLY'), yearly: mockPrice('YEARLY'), monthlyEquivalent: 'EQ' }],
};
jest.mock('@/stores/subscriptionStore', () => ({
  useSubscriptionStore: (select: (s: typeof mockState) => unknown) => select(mockState),
}));
jest.mock('@/services/telemetry', () => ({ trackAction: jest.fn() }));
jest.mock('@/i18n', () => ({ __esModule: true, default: { t: (k: string) => k } }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k: string) => k, i18n: { language: 'en' } }) }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
// The real theme pulls in the stores, whose timers outlive these tests.
jest.mock('@/theme', () => ({ useTheme: () => ({ colors: {} }), useStyles: () => ({}) }));

const original = Platform.OS;
const setOS = (os: string) => { (Platform as { OS: string }).OS = os; };
afterEach(() => setOS(original));

function paywallText(os: string): string {
  setOS(os);
  let tree!: ReactTestRenderer & { toJSON(): unknown };
  act(() => { tree = create(<Paywall feature="f" requiredTier="pro" />) as typeof tree; });
  const text = JSON.stringify(tree.toJSON());
  act(() => tree.unmount());
  return text;
}

it.each([['android', false], ['ios', false], ['web', true]])('purchases on %s: %s', (os, expected) => {
  setOS(os);
  expect(canPurchaseHere()).toBe(expected);
});

it.each(['android', 'ios'])('the %s upgrade sheet has no price or checkout, only where to change the plan', (os) => {
  const text = paywallText(os);
  expect(text).toContain('subscription.onWebsite');
  expect(text).not.toContain('MONTHLY');
  expect(text).not.toContain('YEARLY');
  expect(text).not.toContain('subscription.startTrial');
});

it('the web upgrade sheet keeps the prices', () => {
  const text = paywallText('web');
  expect(text).toContain('MONTHLY');
  expect(text).not.toContain('subscription.onWebsite');
});

it('Stripe returns the browser to the plans screen, never to the app scheme', () => {
  const g = globalThis as { window?: { location?: unknown } };
  const hadWindow = g.window;
  g.window = { ...(hadWindow ?? {}), location: { origin: 'https://app.example' } };
  try {
    expect(planReturnUrl('success')).toBe('https://app.example/subscription?checkout=success');
    expect(planReturnUrl()).toBe('https://app.example/subscription');
  } finally {
    g.window = hadWindow;
  }
});

it('waits for the webhook, and reports when the plan never arrives', async () => {
  let loads = 0;
  const load = async () => { loads++; };
  await expect(waitForPaidPlan(load, () => loads >= 3, { delayMs: 0 })).resolves.toBe(true);
  expect(loads).toBe(3);
  await expect(waitForPaidPlan(load, () => false, { attempts: 2, delayMs: 0 })).resolves.toBe(false);
});

it('the note names the website and holds no link', () => {
  expect(en.subscription.onWebsite).toContain('app.ai-budget.pl');
  expect(en.subscription.onWebsite).not.toContain('http');
});
