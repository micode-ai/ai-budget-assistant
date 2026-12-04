import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { useWishlistScreen } from '@/features/wishlist/useWishlistScreen';
import { useIsDesktopWeb } from '../webLayout.constants';
import { WishlistPhone } from './WishlistPhone';
import { WishlistDesktop } from './desktop/WishlistDesktop';

/**
 * The one place that decides, on width alone (the `AnalyticsView.web.tsx`
 * rule). `useWishlistScreen` runs here, ABOVE the split, and is passed down: a
 * resize across 1024 swaps the layout but never remounts the data hook.
 */
export function WishlistView() {
  const data = useWishlistScreen();
  // `?add=1` (the Plan tab's "+") opens the phone layout with its add form open; without it, as before.
  const { add } = useLocalSearchParams<{ add?: string }>();
  const isDesktop = useIsDesktopWeb();
  return isDesktop ? <WishlistDesktop data={data} /> : <WishlistPhone data={data} initialAdding={add === '1'} />;
}
