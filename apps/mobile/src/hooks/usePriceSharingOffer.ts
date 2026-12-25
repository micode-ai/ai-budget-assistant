import { useCallback, useEffect } from 'react';
import { useAuthStore } from '@/stores/authStore';
import { usePriceSharingOfferStore } from '@/stores/priceSharingOfferStore';
import { setPriceSharing } from '@/features/communityPrices/setPriceSharing';
import { trackAction } from '@/services/telemetry';

/**
 * State and handlers of the price-sharing offer. Telemetry: `started` when it appears,
 * `completed` when the user opts in; a refusal reports nothing and reads as `abandoned`.
 */
export function usePriceSharingOffer() {
  const userId = useAuthStore((s) => s.user?.id);
  const pendingUserId = usePriceSharingOfferStore((s) => s.pendingUserId);
  // Compared, so an offer due for one user never shows to the next one who signs in.
  const visible = !!userId && pendingUserId === userId;

  useEffect(() => {
    if (visible) trackAction('price_sharing', 'started');
  }, [visible]);

  const accept = useCallback(() => {
    if (!userId) return;
    const { answer, forgetAnswer } = usePriceSharingOfferStore.getState();
    answer(userId);
    trackAction('price_sharing', 'completed');
    void setPriceSharing(true).then((saved) => {
      if (!saved) forgetAnswer(userId);
    });
  }, [userId]);

  const dismiss = useCallback(() => {
    if (userId) usePriceSharingOfferStore.getState().answer(userId);
  }, [userId]);

  return { visible, accept, dismiss };
}
