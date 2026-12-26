import { View, Text, TouchableOpacity } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAccountStore } from '@/stores/accountStore';
import { useStyles, type Theme } from '@/theme';

/** Persistent strip shown while the selected account is archived. Renders nothing otherwise. */
export function ArchivedBanner() {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  const archived = useAccountStore((s) => !!s.currentAccount()?.archivedAt);
  if (!archived) return null;

  return (
    <View style={styles.bar} accessibilityRole="alert">
      <Text style={styles.text}>{t('accounts.archivedBanner')}</Text>
      <TouchableOpacity onPress={() => router.push('/settings/accounts')} accessibilityRole="button">
        <Text style={styles.action}>{t('accounts.archivedBannerAction')}</Text>
      </TouchableOpacity>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  bar: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[2],
    backgroundColor: theme.colors.warning + '26',
  },
  text: { flex: 1, ...theme.textStyles.caption, color: theme.colors.textPrimary },
  action: { ...theme.textStyles.caption, fontFamily: theme.fonts.bold, color: theme.colors.primary },
});
