import React from 'react';
import { useIsDesktopWeb } from '../webLayout.constants';
import { usePlanScreenData } from '@/features/plan/usePlanScreenData';
import { PlanMobile } from './PlanMobile';
import { PlanDesktop } from './desktop/PlanDesktop';

/**
 * The one file that decides, on width alone: the desktop board at >= 1024, the phone layout below.
 *
 * `usePlanScreenData` is called HERE, once, above the split and passed down as one `data` prop —
 * never inside `PlanMobile`/`PlanDesktop`. A browser resize across 1024 swaps the child, and a hook
 * mounted there would remount and re-fire the planning loads (the `ChatView.web.tsx` rule).
 */
export function PlanView() {
  const data = usePlanScreenData();
  return useIsDesktopWeb() ? <PlanDesktop data={data} /> : <PlanMobile data={data} />;
}
