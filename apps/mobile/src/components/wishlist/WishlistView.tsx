import React from 'react';
import { useWishlistScreen } from '@/features/wishlist/useWishlistScreen';
import { WishlistPhone } from './WishlistPhone';

/**
 * Native. `useWishlistScreen` is called HERE, the parent of the layout — the
 * same shape as `WishlistView.web.tsx`, where the parent sits above the 1024
 * split so a resize never remounts the data hook.
 */
export function WishlistView() {
  const data = useWishlistScreen();
  return <WishlistPhone data={data} />;
}
