import { useCallback, useEffect, useState } from 'react';
import { View, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { toIntlLocale } from '@budget/shared-utils';
import type { DeletedAccountSummary } from '@budget/shared-types';
import { Button } from '@/components/shared/Button';
import { accountsApi } from '@/services/accounts.api';
import { useAccountStore } from '@/stores/accountStore';
import { useStyles, type Theme } from '@/theme';
import { showAlert } from '@/utils/alert';

/**
 * Accounts the user owns and deleted in the last 30 days, with Restore. Draws nothing until a load
 * succeeds with at least one row; a failed load says so instead of looking like "nothing deleted".
 */
export function RecentlyDeletedAccounts() {
  const { t, i18n } = useTranslation();
  const styles = useStyles(createStyles);
  const restoreAccount = useAccountStore((s) => s.restoreAccount);
  // Deleting or restoring changes the live list, which is the signal to read this one again.
  const liveIds = useAccountStore((s) => s.accounts.map((a) => a.id).join());

  const [items, setItems] = useState<DeletedAccountSummary[]>([]);
  const [failed, setFailed] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setItems(await accountsApi.getDeletedAccounts());
      setFailed(false);
    } catch (e) {
      console.warn('Failed to load deleted accounts', e);
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, liveIds]);

  const handleRestore = async (item: DeletedAccountSummary) => {
    setRestoringId(item.id);
    try {
      await restoreAccount(item.id);
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      showAlert(t('common.success'), t('accounts.restored', { name: item.name }));
    } catch (e) {
      showAlert(t('errors.error'), e instanceof Error ? e.message : t('errors.unknown'));
    } finally {
      setRestoringId(null);
    }
  };

  if (!failed && items.length === 0) return null;

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{t('accounts.recentlyDeleted')}</Text>
      {failed ? (
        <View style={styles.row}>
          <Text style={[styles.meta, styles.info]}>{t('accounts.deletedLoadFailed')}</Text>
          <Button label={t('common.retry')} variant="secondary" size="sm" onPress={() => void load()} />
        </View>
      ) : (
        items.map((item) => (
          <View key={item.id} style={styles.row}>
            <View style={styles.info}>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.meta}>
                {t('accounts.deletedLine', {
                  date: new Date(item.deletedAt).toLocaleDateString(toIntlLocale(i18n.language)),
                  days: item.daysLeft,
                })}
              </Text>
            </View>
            <Button
              label={t('accounts.restore')}
              variant="secondary"
              size="sm"
              loading={restoringId === item.id}
              disabled={restoringId !== null}
              onPress={() => void handleRestore(item)}
            />
          </View>
        ))
      )}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  section: {
    marginTop: theme.spacing[4],
    marginBottom: theme.spacing[3],
  },
  sectionTitle: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textTertiary,
    textTransform: 'uppercase' as const,
    letterSpacing: 0.5,
    marginBottom: theme.spacing[2],
  },
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[4],
    marginBottom: theme.spacing[2],
    gap: theme.spacing[3],
  },
  info: {
    flex: 1,
  },
  name: {
    ...theme.textStyles.bodyLargeSemiBold,
    color: theme.colors.textPrimary,
  },
  meta: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
  },
});
