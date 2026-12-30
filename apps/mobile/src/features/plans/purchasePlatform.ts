import { Platform } from 'react-native';

/**
 * Plans are bought on the web build only (ABA-1123). Google Play lets an app that has no Play
 * Billing say in words where a plan is changed, but not open or link to a payment page, so the
 * native app has neither the checkout nor the customer portal.
 */
export function canPurchaseHere(): boolean {
  return Platform.OS === 'web';
}

export const CHECKOUT_PARAM = 'checkout';

/** Where Stripe sends the browser back to: the plans screen of this same web build. */
export function planReturnUrl(result?: 'success' | 'cancel'): string {
  const base = `${window.location.origin}/subscription`;
  return result ? `${base}?${CHECKOUT_PARAM}=${result}` : base;
}

/** Same tab: a tab opened after an awaited request can be stopped by a pop-up blocker. */
export async function openBillingPage(url: string): Promise<true> {
  window.location.assign(url);
  return true;
}

/**
 * The tier comes from the Stripe webhook, which can land after the browser is back, so the plan is
 * re-read a few times. True once it is paid; the app never marks the user upgraded by itself.
 */
export async function waitForPaidPlan(
  load: () => Promise<void>,
  isPaid: () => boolean,
  { attempts = 5, delayMs = 2000 } = {},
): Promise<boolean> {
  for (let i = 0; i < attempts; i++) {
    if (i > 0) await new Promise((resolve) => setTimeout(resolve, delayMs));
    await load();
    if (isPaid()) return true;
  }
  return false;
}
