import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, StyleSheet } from 'react-native';
import { usePathname } from 'expo-router';
import { useAuthStore } from '@/stores/authStore';
import { useTheme } from '@/theme';
import { WebTopBar } from '@/components/WebTopBar';
import { useIsDesktopWeb } from '@/components/webLayout.constants';
import { useDesktopShortcut, useDesktopShortcutsListener } from '@/hooks/useDesktopShortcuts';
import { ShortcutsHelpOverlay } from '@/components/shortcuts/ShortcutsHelpOverlay';
import { CommandPalette } from '@/components/catalog/desktop/CommandPalette';
import { COMMAND_PALETTE_COMBO } from '@/features/shortcuts/commandPalette';

export function WebShell({ children }: { children: React.ReactNode }) {
  const isDesktop = useIsDesktopWeb();

  // Mobile / narrow web: render exactly what we render today. Only one hook
  // (useIsDesktopWeb) runs here, so native never subscribes to route/auth/theme.
  if (!isDesktop) {
    return <>{children}</>;
  }

  return <DesktopShell>{children}</DesktopShell>;
}

function DesktopShell({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const pathname = usePathname();
  const theme = useTheme();
  // Called unconditionally, ABOVE the early return below — the whole reason
  // this file's other hooks (`useAuthStore`, `usePathname`, `useTheme`) all
  // run before the `if` is Rules-of-Hooks safety across a live auth/route
  // change (design-language contract §1's "Rules-of-Hooks-safe when a
  // browser resizes across 1024" applies just as much to signing out while
  // this component stays mounted). It's a genuine no-op on the auth branch:
  // nothing there registers a binding for it to dispatch.
  useDesktopShortcutsListener();
  const { t } = useTranslation();

  const onAuthRoute =
    pathname.startsWith('/(auth)') ||
    pathname.includes('login') ||
    pathname.includes('register') ||
    pathname.includes('forgot-password') ||
    pathname.includes('reset-password') ||
    pathname.includes('verify-email');
  const showChrome = isAuthenticated && !onAuthRoute;

  // The command palette (the feature catalog's search). Its state and its `mod+k` binding live
  // here, ABOVE the early return like every other hook in this component, so signing out or
  // resizing never changes the hook count. `allowInInput`: Ctrl/Cmd+K opens it from inside any
  // text field too (it is the only binding that does). Disabled on the auth branch, which draws
  // no palette. No `Esc` binding — the palette's RN `Modal` owns Esc.
  const [paletteOpen, setPaletteOpen] = useState(false);
  // Not over another dialog: a pick navigates away, and a screen's own `Modal` would stay drawn
  // over the next route (tab screens stay mounted). RN-web marks every open `Modal` `aria-modal`.
  const openPalette = useCallback(() => {
    if (typeof document !== 'undefined' && document.querySelector('[aria-modal="true"]')) return;
    setPaletteOpen(true);
  }, []);
  const closePalette = useCallback(() => setPaletteOpen(false), []);
  // Signing out with the palette open must not leave it to pop up again at the next sign-in.
  useEffect(() => {
    if (!showChrome) setPaletteOpen(false);
  }, [showChrome]);
  // `aboveScopes`: the palette opens a shortcut scope that silences every binding behind it; this
  // one stays live so a second Ctrl/Cmd+K inside the palette is still swallowed (a no-op here)
  // instead of reaching the browser's own Ctrl+K.
  useDesktopShortcut(COMMAND_PALETTE_COMBO, openPalette, {
    allowInInput: true,
    aboveScopes: true,
    enabled: showChrome,
    description: t('featureCatalog.searchPlaceholder'),
  });

  // Unauthenticated / auth flow: no app chrome — just center the form so the
  // login/register screen isn't a stretched full-width sheet.
  if (!showChrome) {
    return (
      <View style={[styles.authRoot, { backgroundColor: theme.colors.background }]}>
        <View style={styles.authColumn}>{children}</View>
      </View>
    );
  }

  // App chrome: full-width top bar over everything, then the sidebar + the
  // content area. The active screen fills the whole area right of the sidebar,
  // so its scrollbar sits at the window's right edge (a "general" page scroll)
  // with no dead gutters. Charts stay capped via useContentWidth.
  //
  // The `?` help overlay mounts here — ONCE, for every authenticated desktop
  // screen — so a screen only ever has to register its OWN bindings
  // (`useDesktopShortcut`) and never has to remember to also render a help
  // sheet. Not mounted on the unauthenticated/auth branch above: there is no
  // app chrome, no search box and no composer there to bind a key to.
  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <WebTopBar onOpenSearch={openPalette} />
      <View style={styles.body}>
        <View style={styles.contentArea}>{children}</View>
      </View>
      <ShortcutsHelpOverlay />
      {paletteOpen && <CommandPalette onClose={closePalette} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  body: { flex: 1, flexDirection: 'row' },
  contentArea: { flex: 1 },
  authRoot: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  authColumn: { flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center' },
});
