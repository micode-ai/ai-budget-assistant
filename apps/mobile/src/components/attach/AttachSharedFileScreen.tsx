import React from 'react';
import { ActivityIndicator, FlatList, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { formatCurrency, toIntlLocale } from '@budget/shared-utils';
import { AccountSwitcher } from '@/components/AccountSwitcher';
import { EmptyState } from '@/components/shared/EmptyState';
import { useAttachSharedFile } from '@/hooks/useAttachSharedFile';
import type { SharedFile } from '@/features/share-intake/shareIntakeQueue';
import type { AttachTarget } from '@/features/share-intake/attachTargets';
import { useTheme, useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';

/** Picks the expense or income that the shared files belong to. Creates nothing. */
export function AttachSharedFileScreen({ files }: { files: SharedFile[] }) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const insets = useSafeAreaInsets();
  const { pending, targets, query, setQuery, status, busy, canEdit, reload, pick } = useAttachSharedFile(files);

  if (!canEdit) {
    // The switcher stays: leaving the screen would delete the shared files.
    return (
      <View style={styles.header}>
        <AccountSwitcher />
        <EmptyState
          icon="eye-outline"
          title={t('shareIntake.viewerBlockedTitle')}
          body={t('shareIntake.viewerBlockedBody')}
          style={styles.empty}
        />
      </View>
    );
  }
  if (pending.length === 0) {
    return <EmptyState icon="document-attach-outline" title={t('attachShared.nothingShared')} style={styles.empty} />;
  }

  const name = (item: AttachTarget) =>
    item.title || t(item.kind === 'expense' ? 'attachShared.untitledExpense' : 'attachShared.untitledIncome');
  const day = (date: Date) =>
    date.toLocaleDateString(toIntlLocale(i18n.language), { day: 'numeric', month: 'short', year: 'numeric' });
  const money = (item: AttachTarget) =>
    `${item.kind === 'income' ? '+' : ''}${formatCurrency(item.amount, item.currencyCode)}`;

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        {!busy && <AccountSwitcher />}
        {pending.map((file) => (
          <View key={file.uri} style={styles.fileRow}>
            <Ionicons name="document-attach-outline" size={18} color={theme.colors.primary} />
            <Text style={styles.fileName} numberOfLines={1}>{file.name}</Text>
          </View>
        ))}
        <TextInput
          style={styles.search}
          value={query}
          onChangeText={setQuery}
          placeholder={t('attachShared.search')}
          placeholderTextColor={theme.colors.textTertiary}
        />
        {busy && <ActivityIndicator color={theme.colors.primary} />}
      </View>
      <FlatList
        data={targets}
        keyExtractor={(item) => `${item.kind}-${item.id}`}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: insets.bottom + theme.spacing[4] }}
        ListEmptyComponent={
          status === 'loading' ? (
            <ActivityIndicator style={styles.empty} color={theme.colors.primary} />
          ) : status === 'failed' ? (
            <EmptyState
              icon="cloud-offline-outline"
              title={t('attachShared.loadFailed')}
              action={{ label: t('common.retry'), onPress: reload }}
              style={styles.empty}
            />
          ) : query.trim() ? (
            <EmptyState icon="search-outline" title={t('attachShared.noMatch')} style={styles.empty} />
          ) : (
            <EmptyState icon="receipt-outline" title={t('attachShared.empty')} style={styles.empty} />
          )
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.row}
            disabled={busy}
            onPress={() => pick(item, name(item), `${money(item)} · ${day(item.date)}`)}
            accessibilityRole="button"
          >
            <Ionicons
              name={item.kind === 'income' ? 'arrow-down-circle-outline' : 'arrow-up-circle-outline'}
              size={22}
              color={item.kind === 'income' ? theme.colors.success : theme.colors.textSecondary}
            />
            <View style={styles.rowText}>
              <Text style={styles.title} numberOfLines={1}>{name(item)}</Text>
              <Text style={styles.date}>{day(item.date)}</Text>
            </View>
            <Text style={styles.amount}>{money(item)}</Text>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  root: { flex: 1 },
  header: { padding: theme.spacing[4], gap: theme.spacing[2] },
  fileRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing[2] },
  fileName: { flex: 1, fontSize: 14, fontFamily: fontFamilies.medium, color: theme.colors.textPrimary },
  search: {
    fontSize: 14,
    fontFamily: fontFamilies.regular,
    color: theme.colors.textPrimary,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.lg,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[2.5],
  },
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3],
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  rowText: { flex: 1 },
  title: { fontSize: 14, fontFamily: fontFamilies.medium, color: theme.colors.textPrimary },
  date: { fontSize: 12, fontFamily: fontFamilies.regular, color: theme.colors.textSecondary },
  amount: { fontSize: 14, fontFamily: fontFamilies.semiBold, color: theme.colors.textPrimary },
  empty: { padding: theme.spacing[6] },
});
