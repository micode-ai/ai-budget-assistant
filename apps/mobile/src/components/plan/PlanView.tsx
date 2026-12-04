import React from 'react';
import { usePlanScreenData } from '@/features/plan/usePlanScreenData';
import { PlanMobile } from './PlanMobile';

/**
 * The Plan tab's body. Native: the phone layout only. `usePlanScreenData` runs HERE, the parent
 * of the layout — the same shape a `.web.tsx` sibling takes above the 1024 split, so a resize
 * never remounts the data hook. The route `app/(tabs)/plan.tsx` stays thin over this component.
 */
export function PlanView() {
  const data = usePlanScreenData();
  return <PlanMobile data={data} />;
}
