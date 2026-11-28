jest.mock('react-native-mmkv', () => {
  const store = new Map<string, boolean>();
  return {
    MMKV: jest.fn().mockImplementation(() => ({
      getBoolean: (k: string) => store.get(k),
      set: (k: string, v: boolean) => store.set(k, v),
    })),
  };
});

import { privacyToggleView, PRIVACY_SHORTCUT_COMBO } from '../privacyToggle';
import { usePrivacyStore } from '@/stores/privacyStore';
import {
  registerShortcut,
  resolveShortcutHandler,
  __resetShortcutRegistryForTests,
} from '@/features/shortcuts/shortcutRegistry';
import { normalizeShortcutEvent } from '@/features/shortcuts/shortcutCombo';

describe('privacyToggleView', () => {
  it('offers to hide while amounts are visible, with the phone icon and key', () => {
    expect(privacyToggleView(false)).toEqual({ icon: 'eye-outline', labelKey: 'privacy.hide', pressed: false });
  });
  it('offers to show and reads as pressed while masked', () => {
    expect(privacyToggleView(true)).toEqual({ icon: 'eye-off-outline', labelKey: 'privacy.show', pressed: true });
  });
});

describe('desktop privacy toggle wiring', () => {
  beforeEach(() => {
    __resetShortcutRegistryForTests();
    usePrivacyStore.setState({ privacyMode: false });
  });

  it('the store toggle the button and shortcut call flips privacyMode', () => {
    usePrivacyStore.getState().toggle();
    expect(usePrivacyStore.getState().privacyMode).toBe(true);
    usePrivacyStore.getState().toggle();
    expect(usePrivacyStore.getState().privacyMode).toBe(false);
  });

  it('a Shift+H keydown normalizes to the registered combo and fires the toggle', () => {
    registerShortcut({
      combo: PRIVACY_SHORTCUT_COMBO,
      description: 'x',
      allowInInput: false,
      handler: () => usePrivacyStore.getState().toggle(),
    });
    const combo = normalizeShortcutEvent({ key: 'H', ctrlKey: false, metaKey: false });
    resolveShortcutHandler(combo, false)?.handler({ preventDefault: () => {} });
    expect(usePrivacyStore.getState().privacyMode).toBe(true);
  });

  it('does not fire while typing in an editable field', () => {
    registerShortcut({ combo: PRIVACY_SHORTCUT_COMBO, allowInInput: false, handler: jest.fn() });
    expect(resolveShortcutHandler('h', true)).toBeNull();
  });
});
