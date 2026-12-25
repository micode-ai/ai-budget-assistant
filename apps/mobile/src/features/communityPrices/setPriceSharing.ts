import { useAuthStore } from '@/stores/authStore';
import { api } from '@/services/api';

/**
 * Turns the community-price consent on or off: optimistic, reverted when the server refuses.
 * The one implementation behind Settings > Data, the community screen's banner and the offer
 * after a receipt scan. Resolves to whether the choice was saved; never throws.
 */
export async function setPriceSharing(value: boolean): Promise<boolean> {
  const { updateUser } = useAuthStore.getState();
  updateUser({ contributeCommunityPrices: value });
  try {
    const res: { leafletConsentNoticeAt?: string | null } | undefined = await api.updateProfile({
      contributeCommunityPrices: value,
    });
    // Every opt-in copy names leaflets, so the server stamps the leaflet consent notice on opt-in;
    // mirroring it keeps that one-time notice from showing on the leaflet screen.
    if (value && res?.leafletConsentNoticeAt) {
      updateUser({ leafletConsentNoticeAt: String(res.leafletConsentNoticeAt) });
    }
    return true;
  } catch (e) {
    console.warn('Failed to update community-price consent', e);
    updateUser({ contributeCommunityPrices: !value });
    return false;
  }
}
