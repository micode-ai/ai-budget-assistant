import '@/utils/webInputReset';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@/stores/authStore';
import { DatabaseProvider } from '@/db/DatabaseProvider';
import { ThemeProvider, useTheme } from '@/theme';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { AiUsageBadge } from '@/components/AiUsageBadge';
import { UpdatePrompt } from '@/components/UpdatePrompt';
import { WhatsNewSpotlight } from '@/components/whatsNew/WhatsNewSpotlight';
import { CaptureToast } from '@/components/CaptureToast';
import { FasterCaptureSuggestion } from '@/components/captureSuggestion/FasterCaptureSuggestion';
import { PriceSharingOffer } from '@/components/communityPrices/PriceSharingOffer';
import { UpgradeGate } from '@/components/UpgradeGate';
import { AlertDialogHost } from '@/components/AlertDialogHost';
import { PdfPasswordHost } from '@/components/PdfPasswordHost';
import { EncryptionUnlockHost } from '@/components/EncryptionUnlockHost';
import { WebShell } from '@/components/WebShell';
import { useIsDesktopWeb } from '@/components/webLayout.constants';
import { APP_ROUTES, getRouteOptions } from '@/navigation/routes';
import { useOrientationLock } from '@/hooks/useOrientationLock';
import { useAppBootstrap } from '@/hooks/useAppBootstrap';
import { useColdStartGate } from '@/hooks/useColdStartGate';
import { useTransferQueueAutoFlush } from '@/hooks/useTransferQueueAutoFlush';
import { useBankNotificationCapture } from '@/hooks/useBankNotificationCapture';
import { useAuthenticatedBootstrap } from '@/hooks/useAuthenticatedBootstrap';
import { useDeletedAccountNotice } from '@/hooks/useDeletedAccountNotice';
import { useNotificationDeepLink } from '@/hooks/useNotificationDeepLink';
import { useTripInviteDeepLink } from '@/hooks/useTripInviteDeepLink';
import { useGroupLinkDeepLink } from '@/hooks/useGroupLinkDeepLink';
import { useShareIntake } from '@/hooks/useShareIntake';
import { useWaitingReceiptsNotice } from '@/hooks/useWaitingReceiptsNotice';
import { useGenericDeepLink } from '@/hooks/useGenericDeepLink';
import { useOAuthConsentResume } from '@/hooks/useOAuthConsentResume';
import { useFirstRunOnboarding } from '@/hooks/useFirstRunOnboarding';
import { useTelemetryScreenViews } from '@/hooks/useTelemetryScreenViews';
import { useFeatureVisitLedger } from '@/hooks/useFeatureVisitLedger';
import { useClientErrorReporting } from '@/hooks/useClientErrorReporting';
import { useStrayFileDropGuard } from '@/hooks/useStrayFileDropGuard';

// Keep the splash screen visible while we fetch resources
SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      gcTime: 1000 * 60 * 30, // 30 minutes
    },
  },
});

function RootNavigator() {
  // A selector, not the whole store: any auth write (isLoading, a user patch) would
  // otherwise re-render every screen below, like usePathname() did.
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const { t } = useTranslation();
  const theme = useTheme();

  useOrientationLock();

  const { fontsLoaded, isInitializing } = useAppBootstrap();
  const coldStartGateReady = useColdStartGate({ isInitializing, isAuthenticated, fontsLoaded });

  useAuthenticatedBootstrap(isAuthenticated);
  useTransferQueueAutoFlush(isAuthenticated);
  useBankNotificationCapture();
  // Unconditional, not behind the cold-start gate: a foreground service
  // stranded by a crash must be cleaned up whether or not anyone signs in.
  useDeletedAccountNotice();
  useNotificationDeepLink(coldStartGateReady);
  useTripInviteDeepLink(coldStartGateReady, t);
  useGroupLinkDeepLink(coldStartGateReady);
  useOAuthConsentResume(coldStartGateReady);
  useShareIntake(coldStartGateReady);
  useWaitingReceiptsNotice(coldStartGateReady && isAuthenticated);
  useFirstRunOnboarding(coldStartGateReady);
  useGenericDeepLink(isInitializing, isAuthenticated);
  useTelemetryScreenViews(coldStartGateReady);
  useFeatureVisitLedger(coldStartGateReady);
  useClientErrorReporting();
  useStrayFileDropGuard();

  // Only changes on a window resize, never on navigation — safe to read here
  // even though this component renders every screen in the app.
  const isDesktopWeb = useIsDesktopWeb();

  if (isInitializing || !fontsLoaded) {
    return null;
  }

  // On desktop web the shell already draws an orange app bar carrying the
  // brand and the navigation, so a secondary screen's own header stacked
  // under it read as two app bars rather than as "you are one level down".
  // Here it becomes a slim page bar on the surface colour instead — same
  // back arrow, same title, but visibly subordinate to the chrome above it.
  // Native and narrow web keep the orange header, which is the only bar there.
  const headerStyle = {
    backgroundColor: isDesktopWeb ? theme.colors.surface : theme.colors.primary,
  };
  const headerTintColor = isDesktopWeb ? theme.colors.textPrimary : theme.colors.textInverse;
  const headerTitleStyle = {
    fontFamily: theme.fonts.bold,
    fontSize: isDesktopWeb ? 16 : 18,
  };

  return (
    <>
      <WebShell>
        <Stack
          screenOptions={{
            headerShown: false,
            headerStyle,
            headerTintColor,
            headerTitleStyle,
            // Centred on a phone; left-aligned on desktop, where a centred
            // title in a full-window bar floats far from the back arrow it
            // belongs to.
            headerTitleAlign: isDesktopWeb ? 'left' : 'center',
            contentStyle: { backgroundColor: theme.colors.background },
          }}
        >
          {APP_ROUTES.map((route) => (
            <Stack.Screen
              key={route.name}
              name={route.name}
              options={{
                ...getRouteOptions(route, { t, isDesktopWeb }),
                ...(route.aiUsageBadge && { headerRight: () => <AiUsageBadge /> }),
              }}
            />
          ))}
        </Stack>
      </WebShell>
      <UpdatePrompt />
      <WhatsNewSpotlight gateOpen={coldStartGateReady} />
      <FasterCaptureSuggestion />
      <PriceSharingOffer />
      <CaptureToast ready={coldStartGateReady && isAuthenticated} />
      <UpgradeGate />
      <AlertDialogHost />
      <PdfPasswordHost />
      <EncryptionUnlockHost />
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />
    </>
  );
}

export default function RootLayout() {
  return (
    <ErrorBoundary>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <ThemeProvider>
          <SafeAreaProvider>
            <QueryClientProvider client={queryClient}>
              <DatabaseProvider>
                <RootNavigator />
              </DatabaseProvider>
            </QueryClientProvider>
          </SafeAreaProvider>
        </ThemeProvider>
      </GestureHandlerRootView>
    </ErrorBoundary>
  );
}
