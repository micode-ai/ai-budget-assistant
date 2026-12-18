import React from 'react';
import { Text, StyleSheet, Platform, type TextStyle } from 'react-native';
import { useTextSizeStore } from '../stores/textSizeStore';
import { maxOsFontScaleFor, scaleTextStyle } from './textScale';

let installed = false;

/**
 * Wraps `Text.render` once so every Text resolves its size through the
 * in-app multiplier. Called from `ThemeProvider` module scope, before any
 * screen renders. No-op (and safe) if the platform Text has no `render`.
 */
export function installTextScale(): void {
  if (installed) return;
  const T = Text as unknown as { render?: (props: any, ref: any) => React.ReactElement | null };
  const original = T.render;
  if (typeof original !== 'function') return;
  installed = true;
  T.render = function ScaledTextRender(props: any, ref: any) {
    const level = useTextSizeStore((s) => s.level);
    if (level === 'default') return original.call(this, props, ref);
    const flat = StyleSheet.flatten(props.style) as TextStyle | undefined;
    const next: Record<string, unknown> = { ...props, style: scaleTextStyle(flat, level) };
    if (Platform.OS !== 'web' && props.maxFontSizeMultiplier == null) {
      next.maxFontSizeMultiplier = maxOsFontScaleFor(level);
    }
    return original.call(this, next, ref);
  };
}
