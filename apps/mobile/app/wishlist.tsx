import React from 'react';
import { WishlistView } from '@/components/wishlist/WishlistView';

/**
 * Wishlist with a cooling-off timer (ABA-903). Thin: `WishlistView` (component-level
 * `.web.tsx` split) decides phone vs desktop; the header is registered in `app/_layout.tsx`.
 */
export default function WishlistScreen() {
  return <WishlistView />;
}
