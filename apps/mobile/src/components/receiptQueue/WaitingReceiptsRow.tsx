import { useEffect, useState } from 'react';
import { View, Text, Image, Pressable, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { getIntlLocale } from '@/i18n';
import { showAlert } from '@/utils/alert';
import { useAccountStore } from '@/stores/accountStore';
import { useReceiptQueueStore } from '@/stores/receiptQueueStore';
import { useWaitingReceipts } from '@/features/receiptQueue/useWaitingReceipts';
import { loadQueueUris } from '@/features/receiptQueue/queueFiles';
import type { QueuedReceipt } from '@/features/receiptQueue/receiptQueue';

function Thumbnail({ item, onOpen }: { item: QueuedReceipt; onOpen: (id: string) => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [uri, setUri] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void loadQueueUris(item.files.slice(0, 1))
      .then((uris) => alive && setUri(uris?.[0] ?? null))
      .catch((e) => console.warn('[receiptQueue] thumbnail not loaded:', e instanceof Error ? e.message : String(e)));
    return () => {
      alive = false;
    };
  }, [item.files]);

  const taken = new Date(item.capturedAt).toLocaleDateString(getIntlLocale(), { day: 'numeric', month: 'short' });

  const confirmDelete = () =>
    showAlert(t('receiptQueue.deleteTitle'), t('receiptQueue.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => useReceiptQueueStore.getState().remove(item.id),
      },
    ]);

  return (
    <View style={styles.item}>
      <Pressable
        onPress={() => onOpen(item.id)}
        accessibilityRole="button"
        accessibilityLabel={`${t('receiptQueue.read')} · ${taken}`}
        style={styles.thumbnail}
      >
        {uri ? (
          <Image source={{ uri }} style={styles.image} />
        ) : (
          <Ionicons name="receipt-outline" size={24} color={theme.colors.textSecondary} />
        )}
      </Pressable>
      <Text style={styles.date}>{taken}</Text>
      <Pressable
        onPress={confirmDelete}
        accessibilityRole="button"
        accessibilityLabel={t('common.delete')}
        hitSlop={8}
        style={styles.delete}
      >
        <Ionicons name="close" size={14} color={theme.colors.textPrimary} />
      </Pressable>
    </View>
  );
}

/** "Receipts waiting" above the transaction list; renders nothing when none are. */
export function WaitingReceiptsRow({ onOpen }: { onOpen: (id: string) => void }) {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  const canEdit = useAccountStore((s) => s.canEdit());
  const waiting = useWaitingReceipts();

  if (!canEdit || waiting.length === 0) return null;

  return (
    <View style={styles.row}>
      <Text style={styles.title}>{t('receiptQueue.rowTitle', { count: waiting.length })}</Text>
      <Text style={styles.hint}>{t('receiptQueue.rowHint')}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.list}>
        {waiting.map((item) => (
          <Thumbnail key={item.id} item={item} onOpen={onOpen} />
        ))}
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  row: {
    marginHorizontal: theme.spacing[4],
    marginVertical: theme.spacing[2],
    padding: theme.spacing[3],
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.surfaceSecondary,
  },
  title: { ...theme.textStyles.bodySmMedium, color: theme.colors.textPrimary },
  hint: { ...theme.textStyles.body, color: theme.colors.textSecondary },
  list: { gap: theme.spacing[3], paddingTop: theme.spacing[2] },
  item: { alignItems: 'center' as const },
  thumbnail: {
    width: 56,
    height: 72,
    borderRadius: theme.borderRadius.lg,
    overflow: 'hidden' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  image: { width: '100%' as const, height: '100%' as const },
  date: { ...theme.textStyles.body, color: theme.colors.textSecondary },
  delete: {
    position: 'absolute' as const,
    top: 0,
    right: 0,
    padding: theme.spacing[1],
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.surface,
  },
});
