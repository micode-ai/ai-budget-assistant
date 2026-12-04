import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { useWishlistScreen } from '@/features/wishlist/useWishlistScreen';
import { WishlistPhone } from './WishlistPhone';

/**
 * Native. `useWishlistScreen` is called HERE, the parent of the layout — the
 * same shape as `WishlistView.web.tsx`, where the parent sits above the 1024
 * split so a resize never remounts the data hook.
 */
export function WishlistView() {
  const data = useWishlistScreen();
  // `?add=1` (the Plan tab's "+") opens the phone layout with its add form open; without it, as before.
  const { add } = useLocalSearchParams<{ add?: string }>();
  return <WishlistPhone data={data} initialAdding={add === '1'} />;
}
