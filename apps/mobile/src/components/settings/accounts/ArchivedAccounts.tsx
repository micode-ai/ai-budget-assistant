import { useCallback, useEffect, useState } from 'react';
import { View, Text } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/shared/Button';
import { useAccountStore } from '@/stores/accountStore';
import { switchAccountAndReload } from '@/stores/switchAccountAndReload';
import { useStyles, type Theme } from '@/theme';
import { showAlert } from '@/utils/alert';

/**
 * Accounts the user belongs to that were archived, with Open (read-only) and, for the owner,
 * Unarchive. Draws nothing until a load finds one; a failed load says so.
 */
export function ArchivedAccounts() {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  const items = useAccountStore((s) => s.archivedAccounts);
  const load = useAccountStore((s) => s.loadArchivedAccounts);
  const unarchive = useAccountStore((s) => s.unarchiveAccount);
  // Archiving or unarchiving changes the live list, which is the signal to read this one again.
  const liveIds = useAccountStore((s) => s.accounts.map((a) => a.id).join());

  const [failed, setFailed] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      await load();
      setFailed(false);
    } catch (e) {
      console.warn('Failed to load archived accounts', e);
      setFailed(true);
    }
  }, [load]);

  useEffect(() => {
    void reload();
  }, [reload, liveIds]);

  const run = async (id: string, action: () => Promise<void>) => {
    setBusyId(id);
    try {
      await action();
    } catch (e) {
      showAlert(t('errors.error'), e instanceof Error ? e.message : t('errors.unknown'));
    } finally {
      setBusyId(null);
    }
  };

  if (!failed && items.length === 0) return null;

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{t('accounts.archivedAccounts')}</Text>
      {failed ? (
        <View style={styles.row}>
          <Text style={[styles.meta, styles.info]}>{t('accounts.archivedLoadFailed')}</Text>
          <Button label={t('common.retry')} variant="secondary" size="sm" onPress={() => void reload()} />
        </View>
      ) : (
        items.map((item) => (
          <View key={item.id} style={styles.row}>
            <View style={styles.info}>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.meta}>{t(`accounts.types.${item.type}`)}</Text>
            </View>
            <Button
              label={t('accounts.openArchived')}
              variant="secondary"
              size="sm"
              disabled={busyId !== null}
              onPress={() =>
                void run(item.id, async () => {
                  await switchAccountAndReload(item.id);
                  router.navigate('/(tabs)');
                })
              }
            />
            {item.myRole === 'owner' && (
              <Button
                label={t('accounts.unarchive')}
                variant="secondary"
                size="sm"
                loading={busyId === item.id}
                disabled={busyId !== null}
                onPress={() => void run(item.id, () => unarchive(item.id))}
              />
            )}
          </View>
        ))
      )}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  section: { marginTop: theme.spacing[4], marginBottom: theme.spacing[3] },
  sectionTitle: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textTertiary,
    textTransform: 'uppercase' as const,
    letterSpacing: 0.5,
    marginBottom: theme.spacing[2],
  },
  row: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    alignItems: 'center' as const,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[4],
    marginBottom: theme.spacing[2],
    gap: theme.spacing[2],
  },
  info: { flex: 1, minWidth: 120 },
  name: { ...theme.textStyles.bodyLargeSemiBold, color: theme.colors.textPrimary },
  meta: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary },
});
