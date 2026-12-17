import { useState } from 'react';
import { View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';
import type { SortDir } from './tableTypes';

/**
 * A real `<button>`, not a `Pressable` styled to look like one — this table
 * is only ever reached through the web platform split (`ExpensesView.web.tsx`
 * -> `ExpensesDesktop` -> here), so it never ships to native, and a genuine
 * button gives keyboard users real semantics plus a focus ring we control
 * explicitly rather than trusting react-native-web's ARIA emulation.
 */
export function SortButton({
  label,
  active,
  direction,
  onPress,
  theme,
  align = 'left',
}: {
  label: string;
  active: boolean;
  direction: SortDir;
  onPress: () => void;
  theme: Theme;
  align?: 'left' | 'right';
}) {
  const [focused, setFocused] = useState(false);
  return (
    <button
      type="button"
      onClick={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={{
        display: 'flex',
        flexDirection: align === 'right' ? 'row-reverse' : 'row',
        alignItems: 'center',
        gap: 4,
        background: 'transparent',
        border: 'none',
        margin: 0,
        padding: '2px 4px',
        font: 'inherit',
        fontFamily: fontFamilies.semiBold,
        fontSize: 12,
        textTransform: 'uppercase',
        letterSpacing: 0.4,
        color: active ? theme.colors.primary : theme.colors.textSecondary,
        cursor: 'pointer',
        borderRadius: 4,
        outline: focused ? `2px solid ${theme.colors.primary}` : 'none',
        outlineOffset: 2,
      }}
    >
      <span>{label}</span>
      {active ? <span aria-hidden="true" style={{ fontFamily: fontFamilies.regular, fontSize: 10 }}>{direction === 'asc' ? '▲' : '▼'}</span> : null}
    </button>
  );
}

/** Shared 16x16 square box both checkboxes render inside — mirrors
 *  `FacetRail.tsx`'s own `CheckboxRow` exactly (same dimensions, same
 *  border/fill convention), so a desktop table checkbox reads as the same
 *  control as the one already shipped beside it in the facet rail. */
function checkboxBoxStyle(theme: Theme, active: boolean) {
  return {
    width: 16,
    height: 16,
    borderRadius: 4,
    borderWidth: 1.5,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderColor: active ? theme.colors.primary : theme.colors.border,
    backgroundColor: active ? theme.colors.primary : theme.colors.surface,
  };
}

/**
 * A row's own checkbox (Step 1/2). Hidden (opacity 0, not unmounted — see
 * the file-level `focusedControlId` note) until the row is hovered, this
 * control (or another in the same row) has focus, or the table already has
 * a selection in progress; a `Pressable`, not a raw `<input type="checkbox">`,
 * to match this app's own themed checkbox look (`FacetRail.tsx`) rather than
 * the browser's native control chrome.
 */
export function RowCheckbox({
  checked,
  visible,
  onPress,
  onFocus,
  onBlur,
  theme,
  accessibilityLabel,
}: {
  checked: boolean;
  visible: boolean;
  onPress: (event: unknown) => void;
  onFocus: () => void;
  onBlur: () => void;
  theme: Theme;
  accessibilityLabel: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      onFocus={onFocus}
      onBlur={onBlur}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={accessibilityLabel}
      style={{ opacity: visible ? 1 : 0, padding: 4 }}
    >
      <View style={checkboxBoxStyle(theme, checked)}>
        {checked && <Ionicons name="checkmark" size={12} color={theme.colors.textInverse} />}
      </View>
    </Pressable>
  );
}

/**
 * The header checkbox (Step 1) — tri-state, and ALWAYS visible (unlike the
 * per-row checkboxes): it's a structural part of the table header, not a
 * hover-revealed row affordance, so hiding it at rest would just make users
 * hunt for it. `state === 'indeterminate'` renders a dash rather than a
 * checkmark, and reports `accessibilityState.checked: 'mixed'` — so it never
 * claims to have selected every visible row when it's only selected some.
 */
export function HeaderCheckbox({
  state,
  onPress,
  theme,
  accessibilityLabel,
}: {
  state: 'checked' | 'unchecked' | 'indeterminate';
  onPress: () => void;
  theme: Theme;
  accessibilityLabel: string;
}) {
  const checked = state === 'checked';
  const indeterminate = state === 'indeterminate';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: indeterminate ? 'mixed' : checked }}
      accessibilityLabel={accessibilityLabel}
      style={{ padding: 4 }}
    >
      <View style={checkboxBoxStyle(theme, checked || indeterminate)}>
        {checked && <Ionicons name="checkmark" size={12} color={theme.colors.textInverse} />}
        {indeterminate && <Ionicons name="remove" size={12} color={theme.colors.textInverse} />}
      </View>
    </Pressable>
  );
}

/**
 * The row's "⋯" button (Step 3) — the keyboard-reachable equivalent of a
 * right-click, per the task brief ("a right-click-only affordance is
 * unreachable by keyboard"). Same hover/focus-reveal treatment as the
 * checkbox (see `focusedControlId`): it stays IN the tab order and clickable
 * at all times, only its opacity is gated, so a keyboard user tabbing onto
 * it reveals it the instant it receives focus rather than finding nothing to
 * activate.
 */
export function RowMenuButton({
  visible,
  onPress,
  onFocus,
  onBlur,
  theme,
  accessibilityLabel,
}: {
  visible: boolean;
  onPress: (event: unknown) => void;
  onFocus: () => void;
  onBlur: () => void;
  theme: Theme;
  accessibilityLabel: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      onFocus={onFocus}
      onBlur={onBlur}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={{ opacity: visible ? 1 : 0, padding: 4, borderRadius: 4 }}
    >
      <Ionicons name="ellipsis-horizontal" size={16} color={theme.colors.textSecondary} />
    </Pressable>
  );
}
