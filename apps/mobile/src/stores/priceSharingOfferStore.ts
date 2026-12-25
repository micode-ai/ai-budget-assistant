import { create } from 'zustand';
import { MMKV } from 'react-native-mmkv';

const mmkv = new MMKV({ id: 'price-sharing-offer' });
const answeredKey = (userId: string) => `answered:${userId}`;

/**
 * The one-time offer to share anonymous prices after a receipt scan. The answer is kept per user
 * on this device. `pendingUserId` is memory only: an offer that was due but never answered (the
 * app closed first) comes back with the next scan.
 */
interface PriceSharingOfferState {
  pendingUserId: string | null;
  isAnswered: (userId: string) => boolean;
  offer: (userId: string) => void;
  /** Any outcome, a dismissal included: the offer is not repeated. */
  answer: (userId: string) => void;
  /** The opt-in could not be saved, so the user may be asked again after another scan. */
  forgetAnswer: (userId: string) => void;
}

export const usePriceSharingOfferStore = create<PriceSharingOfferState>((set) => ({
  pendingUserId: null,
  isAnswered: (userId) => mmkv.getBoolean(answeredKey(userId)) ?? false,
  offer: (userId) => set({ pendingUserId: userId }),
  answer: (userId) => {
    mmkv.set(answeredKey(userId), true);
    set({ pendingUserId: null });
  },
  forgetAnswer: (userId) => mmkv.set(answeredKey(userId), false),
}));
