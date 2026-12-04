import {
  registerShortcut,
  resolveShortcutForPhase,
  __resetShortcutRegistryForTests,
} from '../shortcutRegistry';

/**
 * react-native-web's TextInput stops keydown propagation, so a bubble-phase document listener
 * never sees a key typed in one. Editable targets are therefore resolved in the CAPTURE phase,
 * everything else in the bubble phase as before — each event in exactly one of the two.
 */
describe('resolveShortcutForPhase', () => {
  beforeEach(() => __resetShortcutRegistryForTests());

  it('an allowInInput binding fires from an input in the capture phase (bubble never arrives for an RN TextInput)', () => {
    const palette = jest.fn();
    registerShortcut({ combo: 'mod+k', handler: palette, allowInInput: true });
    expect(resolveShortcutForPhase('mod+k', true, 'capture')?.handler).toBe(palette);
  });

  it('the bubble phase ignores input targets, so a plain input cannot fire it twice', () => {
    registerShortcut({ combo: 'mod+k', handler: jest.fn(), allowInInput: true });
    expect(resolveShortcutForPhase('mod+k', true, 'bubble')).toBeNull();
  });

  it('a binding without allowInInput still never fires from an input', () => {
    registerShortcut({ combo: 'n', handler: jest.fn(), allowInInput: false });
    expect(resolveShortcutForPhase('n', true, 'capture')).toBeNull();
    expect(resolveShortcutForPhase('n', true, 'bubble')).toBeNull();
  });

  it('non-input targets resolve in the bubble phase only, so a row handler that stops propagation still wins', () => {
    const handler = jest.fn();
    registerShortcut({ combo: 'enter', handler, allowInInput: false });
    expect(resolveShortcutForPhase('enter', false, 'capture')).toBeNull();
    expect(resolveShortcutForPhase('enter', false, 'bubble')?.handler).toBe(handler);
  });

  it('an allowInInput binding pressed outside any input fires in the bubble phase only', () => {
    const handler = jest.fn();
    registerShortcut({ combo: 'mod+k', handler, allowInInput: true });
    expect(resolveShortcutForPhase('mod+k', false, 'capture')).toBeNull();
    expect(resolveShortcutForPhase('mod+k', false, 'bubble')?.handler).toBe(handler);
  });
});
