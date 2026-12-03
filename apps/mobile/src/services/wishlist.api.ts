import type { CreateWishlistItemDto, WishlistItem, WishlistSummary } from '@budget/shared-types';
import { httpClient } from './http-client';

/**
 * Wishlist with a cooling-off timer (ABA-903). Online-only REST: the list is
 * personal and low-volume, so it has no SQLite mirror (the precedent of
 * `exchangeRateWatchStore` / `userSubscriptionStore`).
 */
export const wishlistApi = {
  getWishlist(): Promise<WishlistSummary> {
    return httpClient.request<WishlistSummary>('/wishlist');
  },

  createWishlistItem(dto: CreateWishlistItemDto): Promise<WishlistItem> {
    return httpClient.request<WishlistItem>('/wishlist', {
      method: 'POST',
      body: JSON.stringify(dto),
    });
  },

  buyWishlistItem(id: string): Promise<WishlistItem> {
    return httpClient.request<WishlistItem>(`/wishlist/${encodeURIComponent(id)}/buy`, { method: 'POST' });
  },

  dropWishlistItem(id: string): Promise<WishlistItem> {
    return httpClient.request<WishlistItem>(`/wishlist/${encodeURIComponent(id)}/drop`, { method: 'POST' });
  },

  deleteWishlistItem(id: string): Promise<void> {
    return httpClient.request<void>(`/wishlist/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
};
