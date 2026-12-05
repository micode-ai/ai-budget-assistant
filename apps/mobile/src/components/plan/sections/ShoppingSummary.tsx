import React from 'react';
import { router } from 'expo-router';
import { PLAN_SECTION_ACTIONS } from '@/features/plan/planSections';
import { PlanRow } from '../PlanSection';

/** The active list's first unchecked items, by name. Opens the list (items have no screen). */
export function ShoppingSummary({ items }: { items: { id: string; name: string }[] }) {
  return (
    <>
      {items.map((item) => (
        <PlanRow key={item.id} title={item.name} onPress={() => router.push(PLAN_SECTION_ACTIONS.shopping.seeAll)} />
      ))}
    </>
  );
}
