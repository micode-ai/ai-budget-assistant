import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { shouldShowBackupCard } from '@/features/backup/backupFreshness';
import { useBackupStatus } from '@/features/backup/useBackupStatus';
import { useAccountStore } from '@/stores/accountStore';
import { useBackupStatusStore } from '@/stores/backupStatusStore';

/** The home nudge to make a backup. `suppressed` while a more important card holds the spot. */
export function BackupReminderCard({ suppressed }: { suppressed: boolean }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const router = useRouter();
  const { accountId, status } = useBackupStatus();
  const canEdit = useAccountStore((s) => s.canEdit());
  const dismissedAt = useBackupStatusStore((s) => (accountId ? s.dismissedAt[accountId] ?? null : null));

  if (suppressed || !accountId) return null;
  if (!shouldShowBackupCard({ status, canEdit, dismissedAt, now: Date.now() })) return null;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Ionicons name="shield-checkmark-outline" size={20} color={theme.colors.warning} />
        <Text style={styles.title}>{t('backupReminder.cardTitle')}</Text>
        <TouchableOpacity
          onPress={() => useBackupStatusStore.getState().dismiss(accountId)}
          accessibilityRole="button"
          accessibilityLabel={t('backupReminder.dismiss')}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons name="close" size={18} color={theme.colors.textTertiary} />
        </TouchableOpacity>
      </View>
      <Text style={styles.body}>
        {t(status?.lastBackupAt ? 'backupReminder.cardBodyOld' : 'backupReminder.cardBodyNever')}
      </Text>
      <TouchableOpacity onPress={() => router.push('/settings/data')} accessibilityRole="button">
        <Text style={styles.action}>{t('backupReminder.action')}</Text>
      </TouchableOpacity>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    borderWidth: 2,
    borderColor: theme.colors.borderLight,
    padding: theme.spacing[4],
    marginBottom: theme.spacing[4],
    gap: theme.spacing[2],
  },
  header: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
  },
  title: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textPrimary,
    flex: 1,
  },
  body: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
  },
  action: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.primary,
  },
});
