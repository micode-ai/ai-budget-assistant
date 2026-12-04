/**
 * Opening a first-week step's create screen. As with `openForYou`, opening counts as opening the
 * feature, so it is marked visited BEFORE navigating. `via` is the caller's navigation: a router
 * push on the phone, `resolveDialogAction` on desktop. Pure, so it is testable without a renderer.
 */
import type { FirstWeekStep } from './firstWeekSteps';

export interface OpenFirstWeekStepDeps {
  markVisited: (featureId: string) => void;
  via: (route: string) => void;
}

export function openFirstWeekStep(step: Pick<FirstWeekStep, 'featureId' | 'route'>, deps: OpenFirstWeekStepDeps): void {
  deps.markVisited(step.featureId);
  deps.via(step.route);
}
