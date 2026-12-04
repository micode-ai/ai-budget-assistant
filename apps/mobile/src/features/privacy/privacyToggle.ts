/**
 * Pure description of the desktop top bar's privacy (eye) button, so what it
 * shows and which i18n keys it uses are testable without rendering (nothing
 * in this repo renders a component in CI). Same icons and `privacy.*` keys as
 * the phone's `HomeHeroHeader` eye.
 */

/**
 * `h` ("hide"). `normalizeShortcutEvent` lower-cases `event.key` and never
 * reasons about Shift, so `Shift+H` and `h` are the same combo; the plain
 * letter is the honest spelling. No other registered binding uses it
 * (`/`, `n`, arrows, `enter`, `space`, `?`, and `mod+k` — the shell's command palette since the
 * feature catalog; it no longer focuses the transactions search).
 */
export const PRIVACY_SHORTCUT_COMBO = 'h';

export interface PrivacyToggleView {
  icon: 'eye-outline' | 'eye-off-outline';
  /** The action the press performs, as the phone's `accessibilityLabel`. */
  labelKey: 'privacy.hide' | 'privacy.show';
  /** True while amounts are masked: the button reads as "on". */
  pressed: boolean;
}

export function privacyToggleView(masked: boolean): PrivacyToggleView {
  return masked
    ? { icon: 'eye-off-outline', labelKey: 'privacy.show', pressed: true }
    : { icon: 'eye-outline', labelKey: 'privacy.hide', pressed: false };
}
