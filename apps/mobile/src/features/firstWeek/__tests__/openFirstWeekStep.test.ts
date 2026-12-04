import { openFirstWeekStep } from '../openFirstWeekStep';
import { FIRST_WEEK_STEPS } from '../firstWeekSteps';

describe('openFirstWeekStep', () => {
  it('marks the feature visited before navigating to the step route', () => {
    const calls: string[] = [];
    const step = FIRST_WEEK_STEPS.find((s) => s.id === 'wallet')!;
    openFirstWeekStep(step, {
      markVisited: (id) => calls.push(`visit:${id}`),
      via: (route) => calls.push(`via:${route}`),
    });
    expect(calls).toEqual(['visit:wallet', 'via:/wallet/set-balance']);
  });
});
