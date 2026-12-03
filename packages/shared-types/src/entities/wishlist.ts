import type { AffordabilityVerdict } from '../dto/insights';

export type WishlistStatus = 'WAITING' | 'READY' | 'BOUGHT' | 'DROPPED';

export interface WishlistItem {
  id: string;
  accountId: string;
  name: string;
  price: number;
  currency: string;
  url?: string;
  waitHours: number;
  /** ISO timestamp when the cooling-off period ends. */
  remindAt: string;
  status: WishlistStatus;
  createdAt: string;
  /** Present only while WAITING/READY; null when no verdict could be computed. */
  affordability?: AffordabilityVerdict | null;
}

export interface WishlistSummary {
  items: WishlistItem[];
  /**
   * "Saved by waiting": sum of DROPPED item prices, per currency. An ESTIMATE
   * (the user might never have bought it) — all copy must say so.
   */
  savedByWaiting: Record<string, number>;
  droppedCount: number;
}

export interface CreateWishlistItemDto {
  name: string;
  price: number;
  currency: string;
  url?: string;
  /** Cooling-off period in hours: 24 / 168 / 720 presets, or custom 1..8760. */
  waitHours: number;
}
