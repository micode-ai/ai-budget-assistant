/** `useDesktopCreateDialog` — a resumed draft must not leak into the next, fresh dialog. */
import { createElement } from 'react';
import { act, create } from 'react-test-renderer';

let mockDraft: unknown = null;
jest.mock('@/stores/expenseDraftStore', () => ({
  useExpenseDraftStore: (sel: (s: unknown) => unknown) => sel({ draft: mockDraft }),
}));

import { useDesktopCreateDialog } from '../useDesktopCreateDialog';

function render() {
  const result = {} as { current: ReturnType<typeof useDesktopCreateDialog> };
  function Probe() {
    result.current = useDesktopCreateDialog();
    return null;
  }
  act(() => {
    create(createElement(Probe));
  });
  return result;
}

beforeEach(() => {
  mockDraft = null;
});

describe('useDesktopCreateDialog', () => {
  it('opens and closes a fresh dialog of either kind', () => {
    const hook = render();
    act(() => hook.current.openCreate('income'));
    expect(hook.current.createKind).toBe('income');
    expect(hook.current.createInitial).toBeUndefined();
    act(() => hook.current.closeCreate());
    expect(hook.current.createKind).toBeNull();
  });

  it('opens the expense dialog on the draft and forgets that on close', () => {
    mockDraft = {};
    const hook = render();
    expect(hook.current.hasDraft).toBe(true);
    act(() => hook.current.resumeDraft());
    expect(hook.current.createKind).toBe('expense');
    expect(hook.current.createInitial).toEqual({ resumeDraft: '1' });
    act(() => hook.current.closeCreate());
    act(() => hook.current.openCreate('expense'));
    expect(hook.current.createInitial).toBeUndefined();
  });
});
