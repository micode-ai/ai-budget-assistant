import { useCallback } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { useAccountStore } from '@/stores/accountStore';
import { useAuthStore } from '@/stores/authStore';
import { expenseDraftScopeKey, useExpenseDraftStore } from '@/stores/expenseDraftStore';
import { showAlert } from '@/utils/alert';

/** "Resume draft" above the transaction list; renders nothing without an unfinished expense. */
export function ResumeDraftRow({ onResume }: { onResume: () => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const canEdit = useAccountStore((s) => s.canEdit());
  const accountId = useAccountStore((s) => s.currentAccountId);
  const userId = useAuthStore((s) => s.user?.id);
  const draft = useExpenseDraftStore((s) => s.draft);
  const scopeKey = expenseDraftScopeKey(userId, accountId);

  // Re-read on focus too, so a draft that expired while the app stayed open disappears.
  useFocusEffect(
    useCallback(() => {
      useExpenseDraftStore.getState().setScope(scopeKey);
    }, [scopeKey]),
  );

  if (!canEdit || !draft || !scopeKey) return null;

  const { amount, currencyCode, merchant, description } = draft.values;
  const summary = [amount && `${amount} ${currencyCode}`, merchant || description].filter(Boolean).join(' · ');

  const discard = () =>
    showAlert(t('expenseDraft.discardTitle'), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('expenseDraft.discard'),
        style: 'destructive',
        onPress: () => useExpenseDraftStore.getState().remove(scopeKey),
      },
    ]);

  return (
    <View style={styles.row}>
      <Pressable style={styles.main} onPress={onResume} accessibilityRole="button">
        <Ionicons name="create-outline" size={18} color={theme.colors.primary} />
        <View style={styles.texts}>
          <Text style={styles.title}>{t('expenseDraft.resume')}</Text>
          {summary ? (
            <Text style={styles.summary} numberOfLines={1}>
              {summary}
            </Text>
          ) : null}
        </View>
      </Pressable>
      <Pressable
        onPress={discard}
        accessibilityRole="button"
        accessibilityLabel={t('expenseDraft.discard')}
        hitSlop={8}
        style={styles.discard}
      >
        <Ionicons name="close" size={18} color={theme.colors.textSecondary} />
      </Pressable>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    marginHorizontal: theme.spacing[4],
    marginVertical: theme.spacing[2],
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.surfaceSecondary,
  },
  main: {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    paddingVertical: theme.spacing[2.5],
    paddingHorizontal: theme.spacing[3],
  },
  texts: { flex: 1 },
  title: { ...theme.textStyles.bodySmMedium, color: theme.colors.textPrimary },
  summary: { ...theme.textStyles.body, color: theme.colors.textSecondary },
  discard: { padding: theme.spacing[3] },
});
