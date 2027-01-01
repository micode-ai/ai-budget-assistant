import { View, Text, TouchableOpacity } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import type { SafeToSpendResponse } from '@budget/shared-types';
import { useStyles, useTheme, type Theme } from '@/theme';
import { usePrivacyStore } from '@/stores/privacyStore';
import { AccountSwitcher, CurrencyPill } from '@/components/AccountSwitcher';
import { IconButton } from '@/components/shared/IconButton';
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
        <IconButton
          icon={privacyMode ? 'eye-off-outline' : 'eye-outline'}
          accessibilityLabel={t(privacyMode ? 'privacy.show' : 'privacy.hide')}
          onPress={togglePrivacy}
          backgroundColor={`${theme.colors.textInverse}26`}
          color={theme.colors.textInverse}
        />
        {/* "All features" search: opens the catalog with the field focused. */}
        <IconButton
          icon="search-outline"
          accessibilityLabel={t('featureCatalog.searchPlaceholder')}
          onPress={() => router.push('/features?focus=1' as any)}
          backgroundColor={`${theme.colors.textInverse}26`}
          color={theme.colors.textInverse}
        />
        <IconButton
          icon="notifications-outline"
          accessibilityLabel={t('alerts.title')}
          onPress={() => router.push('/alerts' as any)}
          backgroundColor={`${theme.colors.textInverse}26`}
          color={theme.colors.textInverse}
        >
          {unreadAlertCount > 0 && (
            <View style={styles.alertBadge}>
              <Text style={styles.alertBadgeText}>{unreadAlertCount > 9 ? '9+' : unreadAlertCount}</Text>
            </View>
          )}
        </IconButton>
        <IconButton
          icon="settings-outline"
          accessibilityLabel={t('nav.settings')}
          onPress={() => router.push('/settings')}
          backgroundColor={`${theme.colors.textInverse}26`}
          color={theme.colors.textInverse}
          edge="end"
        />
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
    // 6 less than the visual gap on each side: the 48px buttons carry it.
    paddingTop: 2,
    paddingBottom: 6,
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
