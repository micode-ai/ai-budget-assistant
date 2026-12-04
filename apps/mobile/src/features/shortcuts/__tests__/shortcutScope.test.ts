import {
  registerShortcut,
  resolveShortcutHandler,
  openShortcutScope,
  __resetShortcutRegistryForTests,
} from '../shortcutRegistry';

/**
 * The command palette opens a shortcut scope: while it is open, bindings registered by the
 * screens behind it (the transactions table's `enter`/arrows, `n`) must not fire — even when
 * focus sits on a palette row rather than in its field, where the editable-target block does
 * not apply.
 */
describe('shortcut scopes', () => {
  beforeEach(() => __resetShortcutRegistryForTests());

  it('a binding registered before the scope opened does not fire while it is open', () => {
    registerShortcut({ combo: 'enter', handler: jest.fn(), allowInInput: false });
    registerShortcut({ combo: 'n', handler: jest.fn(), allowInInput: false });
    openShortcutScope();
    expect(resolveShortcutHandler('enter', false)).toBeNull();
    expect(resolveShortcutHandler('n', false)).toBeNull();
  });

  it('closing the scope restores the background bindings', () => {
    const handler = jest.fn();
    registerShortcut({ combo: 'enter', handler, allowInInput: false });
    const close = openShortcutScope();
    close();
    expect(resolveShortcutHandler('enter', false)?.handler).toBe(handler);
  });

  it('a binding registered inside the scope still fires', () => {
    registerShortcut({ combo: 'enter', handler: jest.fn(), allowInInput: false });
    openShortcutScope();
    const inside = jest.fn();
    registerShortcut({ combo: 'enter', handler: inside, allowInInput: false });
    expect(resolveShortcutHandler('enter', false)?.handler).toBe(inside);
  });

  it('an aboveScopes binding (the palette combo itself) still fires, so the browser default stays suppressed', () => {
    const palette = jest.fn();
    registerShortcut({ combo: 'mod+k', handler: palette, allowInInput: true, aboveScopes: true });
    openShortcutScope();
    expect(resolveShortcutHandler('mod+k', true)?.handler).toBe(palette);
  });

  it('nested scopes: closing the inner one leaves the outer in force', () => {
    registerShortcut({ combo: 'n', handler: jest.fn(), allowInInput: false });
    openShortcutScope();
    const mid = jest.fn();
    registerShortcut({ combo: 'x', handler: mid, allowInInput: false });
    const closeInner = openShortcutScope();
    expect(resolveShortcutHandler('x', false)).toBeNull();
    closeInner();
    expect(resolveShortcutHandler('x', false)?.handler).toBe(mid);
    expect(resolveShortcutHandler('n', false)).toBeNull();
  });

  it('closing twice is harmless', () => {
    const handler = jest.fn();
    registerShortcut({ combo: 'n', handler, allowInInput: false });
    const close = openShortcutScope();
    close();
    close();
    expect(resolveShortcutHandler('n', false)?.handler).toBe(handler);
  });
});
