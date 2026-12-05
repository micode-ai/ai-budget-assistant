import { router } from 'expo-router';
import { transferPrefillParams, type TransferPrefill } from '../wallet/transferPrefill';

/**
 * H8 "Edit before saving" from a detail surface. A phone detail ROUTE is replaced by the transfer
 * form, so the form's own `router.back()` returns to the list rather than to an entry the transfer
 * just deleted. A desktop dialog (`closeHost` given) is not a route: it closes first, then the form
 * is pushed over the screen underneath.
 */
export function openMirrorTransferFormFromDetail(prefill: TransferPrefill, closeHost?: () => void): void {
  const href = { pathname: '/wallet/transfer' as const, params: transferPrefillParams(prefill) };
  if (closeHost) {
    closeHost();
    router.push(href);
  } else {
    router.replace(href);
  }
}

/** From the wallet: pushed, so saving returns to the wallet. */
export function openMirrorTransferFormFromWallet(prefill: TransferPrefill): void {
  router.push({ pathname: '/wallet/transfer', params: transferPrefillParams(prefill) });
}
