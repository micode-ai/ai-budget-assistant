import React from 'react';
import { StyleSheet, PixelRatio, Platform, type TextStyle } from 'react-native';
import { useTextSizeStore } from '../stores/textSizeStore';
import { maxOsFontScaleFor, scaleTextStyle } from './textScale';

type Props = Record<string, any>;
type Render = (props: Props, ref?: unknown) => React.ReactNode;

let installed = false;

/** The props of one Text at the chosen size. Subscribes the Text to the setting. */
function useScaledProps(props: Props): Props {
  const level = useTextSizeStore((s) => s.level);
  // Icon glyphs are Text too; they opt out of the OS font scale with this prop, so out of ours as well.
  if (level === 'default' || props.allowFontScaling === false) return props;
  const next: Props = { ...props, style: scaleTextStyle(StyleSheet.flatten(props.style) as TextStyle | undefined, level) };
  if (Platform.OS !== 'web' && props.maxFontSizeMultiplier == null) {
    next.maxFontSizeMultiplier = maxOsFontScaleFor(level, PixelRatio.getFontScale());
  }
  return next;
}

/**
 * Makes every Text resolve its size through the in-app multiplier. Called once from `ThemeProvider`
 * module scope, before any screen renders.
 *
 * On web, Text is a `forwardRef` object whose `render` can be wrapped. On native it is a plain
 * function since React Native 0.80 and has no `render`, so the `Text` export of the module is
 * replaced instead: importers read it from the module at render time.
 */
export function installTextScale(): void {
  if (installed) return;
  installed = true;
  // The module object itself: an `import *` could be a copy of it.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const RN = require('react-native') as { Text: any };
  const Original = RN.Text;

  if (typeof Original.render === 'function') {
    const render: Render = Original.render;
    Original.render = function ScaledTextRender(props: Props, ref: unknown) {
      return render.call(this, useScaledProps(props), ref);
    };
    return;
  }

  const isClass = !!Original.prototype?.isReactComponent;
  const ScaledText: Render & { displayName?: string } = (props) => {
    const next = useScaledProps(props);
    // Called directly, so that a Text costs no extra component. `ref` is an ordinary prop here.
    return isClass ? React.createElement(Original, next) : (Original as Render)(next);
  };
  ScaledText.displayName = 'Text';
  Object.defineProperty(RN, 'Text', { configurable: true, enumerable: true, get: () => ScaledText });
}
