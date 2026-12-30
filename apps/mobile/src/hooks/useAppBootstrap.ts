import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { FONT_SOURCES, FONT_WAIT_LIMIT_MS } from '@/theme/fontSources';
import { useAuthStore } from '@/stores/authStore';
import { initializeDatabase } from '@/db/client';
import { loadSavedLanguage } from '@/i18n';

export interface AppBootstrapState {
  fontsLoaded: boolean;
  isInitializing: boolean;
}

/**
 * Owns app cold-boot concerns: Montserrat font loading, the one-time
 * `prepare()` effect (SQLite init → saved-language load → auth
 * `initialize()`), and hiding the splash screen once auth init is done and the
 * fonts are loaded, failed or (web) took too long.
 *
 * Returns the two booleans the rest of `RootNavigator` (and the sibling
 * deep-link hooks, via `useColdStartGate`) gate on.
 */
export function useAppBootstrap(): AppBootstrapState {
  const isInitializing = useAuthStore((s) => s.isInitializing);
  const initialize = useAuthStore((s) => s.initialize);

  const [fontsReady, fontError] = useFonts(FONT_SOURCES);
  const [fontWaitOver, setFontWaitOver] = useState(false);
  useEffect(() => {
    if (FONT_WAIT_LIMIT_MS === null) return;
    const timer = setTimeout(() => setFontWaitOver(true), FONT_WAIT_LIMIT_MS);
    return () => clearTimeout(timer);
  }, []);
  // A font that failed to load used to leave the screen blank for good.
  const fontsLoaded = fontsReady || fontError !== null || fontWaitOver;

  useEffect(() => {
    async function prepare() {
      try {
        await initializeDatabase();
        await loadSavedLanguage();
        await initialize();
      } catch (e) {
        console.warn('Error initializing app:', e);
      }
    }

    prepare();
  }, [initialize]);

  useEffect(() => {
    if (!isInitializing && fontsLoaded) {
      SplashScreen.hideAsync();
      // The HTML splash that scripts/inject-pwa-tags.js puts behind the app.
      if (Platform.OS === 'web') document.getElementById('boot-splash')?.remove();
    }
  }, [isInitializing, fontsLoaded]);

  return { fontsLoaded, isInitializing };
}
