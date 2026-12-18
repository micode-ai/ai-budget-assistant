import React, { createContext, useContext, useEffect, useMemo } from 'react';
import { useColorScheme, Platform } from 'react-native';
import { useThemeStore } from '@/stores/themeStore';
import { useAuthStore } from '@/stores/authStore';
import { lightColors, darkColors, type ThemeColors } from './colors';
import { deriveAccentColors } from './deriveAccent';
import { shadows, darkShadows, type ShadowPresets } from './shadows';
import { spacing } from './spacing';
import { borderRadius } from './borderRadius';
import { textStyles, fontFamilies } from './typography';
import { installTextScale } from './installTextScale';

// Every Text resolves its size through the in-app Text size multiplier.
installTextScale();

export interface Theme {
  colors: ThemeColors;
  shadows: ShadowPresets;
  spacing: typeof spacing;
  borderRadius: typeof borderRadius;
  textStyles: typeof textStyles;
  fonts: typeof fontFamilies;
  isDark: boolean;
}

const defaultTheme: Theme = {
  colors: lightColors,
  shadows,
  spacing,
  borderRadius,
  textStyles,
  fonts: fontFamilies,
  isDark: false,
};

const ThemeContext = createContext<Theme>(defaultTheme);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const localMode = useThemeStore((s) => s.mode);
  const localAccent = useThemeStore((s) => s.accent);
  const user = useAuthStore((s) => s.user);
  const systemScheme = useColorScheme();

  // When authenticated, the user row is the sole source of truth; otherwise
  // fall back to the local MMKV mirror (instant paint / pre-auth screens).
  const mode = user?.themeMode ?? localMode ?? 'system';
  const accent = user ? (user.accentColor ?? null) : (localAccent ?? null);

  const isDark = mode === 'system' ? systemScheme === 'dark' : mode === 'dark';

  const theme = useMemo<Theme>(() => {
    const base = isDark ? darkColors : lightColors;
    const colors: ThemeColors = accent
      ? { ...base, ...deriveAccentColors(base, accent, isDark) }
      : base;
    return {
      colors,
      shadows: isDark ? darkShadows : shadows,
      spacing,
      borderRadius,
      textStyles,
      fonts: fontFamilies,
      isDark,
    };
  }, [isDark, accent]);

  // Web only: tell the browser which scheme its OWN chrome should use, so the
  // native scrollbars, form controls and caret follow the app's theme instead
  // of staying light on a black page. `color-scheme` is the standards-based
  // way to do this — styling ::-webkit-scrollbar would cover one engine and
  // leave the caret and form controls wrong anyway. No-op off web.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
  }, [isDark]);

  // Web only: the page's base font. React Native's <Text> sets its own family,
  // but raw DOM text does not - above all the SVG <text> that chart libraries
  // draw (gifted-charts' point labels take no font prop), which otherwise
  // inherits the browser default serif (ABA-894 follow-up, seen on the live
  // build). SVG text inherits font-family through CSS, so setting it on <body>
  // reaches every chart at once. The family is the expo-font registered name.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    document.body.style.fontFamily = `${fontFamilies.regular}, system-ui, sans-serif`;
  }, []);

  return (
    <ThemeContext.Provider value={theme}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}
