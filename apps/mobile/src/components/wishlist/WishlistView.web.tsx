import React from 'react';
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
  const isDesktop = useIsDesktopWeb();
  return isDesktop ? <WishlistDesktop data={data} /> : <WishlistPhone data={data} />;
}
