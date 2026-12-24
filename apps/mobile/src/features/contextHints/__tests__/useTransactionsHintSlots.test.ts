/** `useTransactionsHintSlots` — one hint per screen on desktop transactions. */
import { createElement } from 'react';
import { act, create } from 'react-test-renderer';
import type { ScreenFilterState } from '@/features/expenses/savedViews';

jest.mock('../useSavedFilterHint', () => ({
  useSavedFilterHint: () => ({ previousVisit: null, changedThisVisit: false }),
}));

import { useTransactionsHintSlots } from '../useTransactionsHintSlots';

function render() {
  const result = {} as { current: ReturnType<typeof useTransactionsHintSlots> };
  function Probe() {
    result.current = useTransactionsHintSlots({} as ScreenFilterState);
    return null;
  }
  act(() => {
    create(createElement(Probe));
  });
  return result;
}

describe('useTransactionsHintSlots', () => {
  it('leaves the merchant hint its slot until something ranks above it', () => {
    const hook = render();
    expect(hook.current.merchantHintSuppressed).toBe(false);

    act(() => hook.current.onSavedViewsHintShown(true));
    expect(hook.current.savedViewsHintSuppressed).toBe(false);
    expect(hook.current.merchantHintSuppressed).toBe(true);

    act(() => hook.current.onTopHintShown(true));
    expect(hook.current.savedViewsHintSuppressed).toBe(true);
    expect(hook.current.merchantHintSuppressed).toBe(true);
  });
});
