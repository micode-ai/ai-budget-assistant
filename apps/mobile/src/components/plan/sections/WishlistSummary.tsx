import React from 'react';
import { router } from 'expo-router';
import { formatCurrency } from '@budget/shared-utils';
import type { WishlistItem } from '@budget/shared-types';
import { PLAN_SECTION_ACTIONS } from '@/features/plan/planSections';
import { PlanRow } from '../PlanSection';

/** A couple of items still cooling off: name and price. Opens the wishlist (no item screen). */
export function WishlistSummary({ items }: { items: WishlistItem[] }) {
  return (
    <>
      {items.map((item) => (
        <PlanRow
          key={item.id}
          title={item.name}
          value={formatCurrency(item.price, item.currency)}
          onPress={() => router.push(PLAN_SECTION_ACTIONS.wishlist.seeAll)}
        />
      ))}
    </>
  );
}
