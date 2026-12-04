import { View, Text, TouchableOpacity } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import type { SafeToSpendResponse } from '@budget/shared-types';
import { useStyles, useTheme, type Theme } from '@/theme';
import { usePrivacyStore } from '@/stores/privacyStore';
import { AccountSwitcher, CurrencyPill } from '@/components/AccountSwitcher';
import { fontFamilies } from '@/theme/typography';

interface HomeHeroHeaderProps {
  showQuickActions: boolean;
  unreadAlertCount: number;
  showSafeToSpend: boolean;
  hasSafeToSpend: boolean;
  safeToSpendData: SafeToSpendResponse | null;
  onOpenSafeToSpend: () => void;
}

export function HomeHeroHeader({
  showQuickActions,
  unreadAlertCount,
  showSafeToSpend,
  hasSafeToSpend,
  safeToSpendData,
  onOpenSafeToSpend,
}: HomeHeroHeaderProps) {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  const theme = useTheme();
  const privacyMode = usePrivacyStore((s) => s.privacyMode);
  const togglePrivacy = usePrivacyStore((s) => s.toggle);

  return (
    <View style={[styles.heroHeader, !showQuickActions && styles.heroHeaderNoStrip]}>
      <View style={styles.heroTopRow}>
        <AccountSwitcher compact showCurrency={false} shrinkable />
        <CurrencyPill compact />
        <View style={styles.heroTopSpacer} />
        <TouchableOpacity
          onPress={togglePrivacy}
          style={[styles.settingsButton, styles.bellButton]}
          accessibilityRole="button"
          accessibilityLabel={t(privacyMode ? 'privacy.show' : 'privacy.hide')}
        >
          <Ionicons name={privacyMode ? 'eye-off-outline' : 'eye-outline'} size={22} color={theme.colors.textInverse} />
        </TouchableOpacity>
        {/* "All features" search: opens the catalog with the field focused. */}
        <TouchableOpacity
          onPress={() => router.push('/features?focus=1' as any)}
          style={[styles.settingsButton, styles.bellButton]}
          accessibilityRole="button"
          accessibilityLabel={t('featureCatalog.searchPlaceholder')}
        >
          <Ionicons name="search-outline" size={22} color={theme.colors.textInverse} />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => router.push('/alerts' as any)}
          style={[styles.settingsButton, styles.bellButton]}
          accessibilityRole="button"
          accessibilityLabel={t('alerts.title')}
        >
          <Ionicons name="notifications-outline" size={22} color={theme.colors.textInverse} />
          {unreadAlertCount > 0 && (
            <View style={styles.alertBadge}>
              <Text style={styles.alertBadgeText}>{unreadAlertCount > 9 ? '9+' : unreadAlertCount}</Text>
            </View>
          )}
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => router.push('/settings')}
          style={styles.settingsButton}
          accessibilityRole="button"
          accessibilityLabel={t('nav.settings')}
        >
          <Ionicons name="settings-outline" size={22} color={theme.colors.textInverse} />
        </TouchableOpacity>
      </View>
      <View style={styles.heroDivider} />
      {/* Safe-to-spend hero number — shown when widget is visible and data available */}
      {showSafeToSpend && hasSafeToSpend && safeToSpendData && (
        <TouchableOpacity
          style={styles.heroStsRow}
          onPress={onOpenSafeToSpend}
          activeOpacity={0.7}
        >
          <View>
            <Text style={styles.heroStsLabel}>{t('safeToSpend.title')}</Text>
            <Text style={styles.heroStsAmount}>
              {formatCurrency(safeToSpendData.safeToSpendToday, safeToSpendData.baseCurrency)}
            </Text>
            {/* ABA-784: the figure counts from a zero balance — say so where it is read, not only in the sheet. */}
            {safeToSpendData.walletBalanceUnset && (
              <View style={styles.heroStsUnsetRow}>
                <Ionicons name="alert-circle-outline" size={12} color={`${theme.colors.textInverse}D9`} />
                <Text style={styles.heroStsUnset}>{t('safeToSpend.balanceUnsetShort')}</Text>
              </View>
            )}
          </View>
          <Ionicons name="chevron-forward" size={16} color={`${theme.colors.textInverse}B3`} />
        </TouchableOpacity>
      )}
    </View>
  );
}

// Everything on the primary hero takes its ink from textInverse (dark in the
// dark theme, see ABA-893); the translucent variants keep their old alphas as
// hex suffixes (D9=0.85, BF=0.75, B3=0.7, 8C=0.55, 26=0.15).
const createStyles = (theme: Theme) => ({
  // Orange Hero Header — paddingBottom leaves room for the first quick-action
  // row to overlap up into the orange (the grid uses a matching negative margin).
  heroHeader: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing[4],
    paddingBottom: 24,
  },
  heroHeaderNoStrip: {
    paddingBottom: theme.spacing[1],
  },
  heroTopRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingTop: theme.spacing[2],
    paddingBottom: theme.spacing[3],
  },
  settingsButton: {
    width: 36,
    height: 36,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    flexShrink: 0,
    backgroundColor: `${theme.colors.textInverse}26`,
    borderRadius: 18,
  },
  // spacing[1], not [2]: the right cluster holds four 36px buttons since the catalog search
  // joined it, and a 360dp phone has no room to spare (the account pill shrinks first).
  bellButton: {
    marginRight: theme.spacing[1],
  },
  alertBadge: {
    position: 'absolute' as const,
    top: 2,
    right: 2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: theme.colors.danger,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: 3,
  },
  alertBadgeText: {
    color: theme.colors.onSemantic,
    fontSize: 10,
    fontFamily: fontFamilies.bold,
  },
  heroTopSpacer: {
    flex: 1,
  },
  // Centered white separator under the header controls (matches the tab headers).
  heroDivider: {
    alignSelf: 'center' as const,
    width: '95%' as const,
    height: 1.5,
    borderRadius: 1,
    backgroundColor: `${theme.colors.textInverse}8C`,
    marginBottom: theme.spacing[2],
  },
  // Safe-to-spend hero number
  heroStsRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingHorizontal: theme.spacing[1],
    paddingBottom: theme.spacing[3],
  },
  heroStsLabel: {
    ...theme.textStyles.caption,
    color: `${theme.colors.textInverse}BF`,
    marginBottom: 2,
  },
  heroStsUnsetRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 4,
    marginTop: 2,
  },
  heroStsUnset: {
    ...theme.textStyles.caption,
    color: `${theme.colors.textInverse}D9`,
  },
  heroStsAmount: {
    fontSize: 22,
    fontFamily: theme.fonts.bold,
    color: theme.colors.textInverse,
    fontWeight: '900' as const,
  },
});
