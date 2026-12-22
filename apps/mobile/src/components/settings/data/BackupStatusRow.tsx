import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { backupAge } from '@/features/backup/backupFreshness';
import { useBackupStatus } from '@/features/backup/useBackupStatus';

/** "Last backup: 3 months ago", with a warning icon when there is none or it is old. */
export function BackupStatusRow() {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const { status } = useBackupStatus();

  if (!status) return null;
  const age = backupAge(status.lastBackupAt, Date.now());
  const label =
    age.kind === 'never'
      ? t('backupReminder.never')
      : age.kind === 'today'
        ? t('backupReminder.today')
        : t(age.kind === 'days' ? 'backupReminder.daysAgo' : 'backupReminder.monthsAgo', { count: age.count });

  return (
    <View style={styles.row}>
      <Ionicons
        name={age.stale ? 'warning-outline' : 'checkmark-circle-outline'}
        size={18}
        color={age.stale ? theme.colors.warning : theme.colors.success}
      />
      <Text style={[styles.text, age.stale && styles.stale]}>{label}</Text>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    marginBottom: theme.spacing[3],
  },
  text: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textTertiary,
    flex: 1,
  },
  stale: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textPrimary,
  },
});
