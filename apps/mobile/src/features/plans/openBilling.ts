import i18n from '@/i18n';
import { showAlert } from '@/utils/alert';

/**
 * Gets a Stripe URL and opens it, telling the user when that fails. Returns null on failure, so a
 * caller never treats a page that did not open as a finished purchase.
 */
export async function openBilling<T>(
  getUrl: () => Promise<string>,
  open: (url: string) => Promise<T>,
): Promise<T | null> {
  try {
    return await open(await getUrl());
  } catch (error) {
    console.warn('Failed to open the billing page:', error);
    showAlert(i18n.t('subscription.checkoutFailed'), i18n.t('subscription.checkoutFailedBody'));
    return null;
  }
}
