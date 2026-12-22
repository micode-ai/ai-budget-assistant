import { useEffect, useMemo, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, Share, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import { useTranslation } from 'react-i18next';
import type { Expense } from '@budget/shared-types';
import { useStyles, useTheme, type Theme } from '@/theme';
import { Button } from '@/components/shared/Button';
import { showAlert } from '@/utils/alert';
import { displayCategoryName } from '@/utils/categoryDisplayName';
import { useExpenseStore } from '@/stores/expenseStore';
import { useCategoryStore } from '@/stores/categoryStore';
import {
  buildTransactionShareText,
  DEFAULT_SHARE_OPTIONS,
  type TransactionShareOptions,
} from '@/features/share/transactionShare';

interface Props {
  visible: boolean;
  expense: Expense;
  onClose: () => void;
}

/** Text share of one transaction with privacy toggles. Same sheet on phone and desktop web. */
export function ShareTransactionSheet({ visible, expense, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const insets = useSafeAreaInsets();
  const [opts, setOpts] = useState<TransactionShareOptions>(DEFAULT_SHARE_OPTIONS);
  const items = useExpenseStore((s) => s.expenseItems[expense.id]);
  const loadExpenseItems = useExpenseStore((s) => s.loadExpenseItems);
  useEffect(() => {
    if (visible) loadExpenseItems(expense.id);
  }, [visible, expense.id, loadExpenseItems]);
  const categories = useCategoryStore((s) => s.categories);

  const text = useMemo(() => {
    const category = categories.find((c) => c.id === expense.categoryId) ?? expense.category;
    const cat = displayCategoryName(category, i18n.language) || undefined;
    return buildTransactionShareText(
      {
        merchant: expense.merchant,
        description: expense.description,
        amount: expense.amount,
        currencyCode: expense.currencyCode,
        date: expense.date,
        categoryName: cat,
        notes: expense.notes,
        items: (items ?? []).map((i) => ({
          description: i.description,
          quantity: i.quantity,
          totalPrice: i.totalPrice,
        })),
      },
      opts,
      {
        category: t('shareTx.category'),
        note: t('shareTx.note'),
        items: t('shareTx.items'),
        footer: t('shareTx.footer'),
      },
      i18n.language === 'br' ? 'pt-BR' : i18n.language === 'ua' ? 'uk' : i18n.language,
    );
  }, [expense, items, categories, opts, t, i18n.language]);

  const send = async () => {
    try {
      if (Platform.OS === 'web') {
        const nav = typeof navigator !== 'undefined'
          ? (navigator as Navigator & { share?: (d: { text: string }) => Promise<void> })
          : undefined;
        if (nav?.share) {
          await nav.share({ text });
        } else {
          await Clipboard.setStringAsync(text);
          showAlert(t('shareTx.title'), t('shareTx.copied'));
        }
      } else {
        await Share.share({ message: text });
      }
      onClose();
    } catch {
      // dismissed or unavailable - keep the sheet open
    }
  };

  const toggles: Array<{ key: keyof TransactionShareOptions; label: string }> = [
    { key: 'hideCategory', label: t('shareTx.hideCategory') },
    { key: 'hideNote', label: t('shareTx.hideNote') },
    { key: 'includeItems', label: t('shareTx.includeItems') },
  ];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={[styles.sheet, { paddingBottom: theme.spacing[6] + insets.bottom }]}>
          <Text style={styles.title}>{t('shareTx.title')}</Text>
          {/* A long receipt must not push the switches and the button off the screen. */}
          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
            <Text style={styles.preview} selectable>{text}</Text>
            {toggles.map((row) => (
              <View key={row.key} style={styles.row}>
                <Text style={styles.rowLabel}>{row.label}</Text>
                <Switch
                  value={opts[row.key]}
                  onValueChange={(v) => setOpts((o) => ({ ...o, [row.key]: v }))}
                  trackColor={{ true: theme.colors.primary }}
                />
              </View>
            ))}
            <Text style={styles.hint}>{t('shareTx.privacyHint')}</Text>
          </ScrollView>
          <Button label={t('shareTx.share')} onPress={send} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const createStyles = (theme: Theme) => ({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' as const },
  sheet: {
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.borderRadius.xl,
    borderTopRightRadius: theme.borderRadius.xl,
    padding: theme.spacing[4],
    gap: theme.spacing[3],
    maxWidth: 560,
    maxHeight: '90%' as const,
    width: '100%' as const,
    alignSelf: 'center' as const,
  },
  scroll: { flexShrink: 1, flexGrow: 0 },
  scrollContent: { gap: theme.spacing[3] },
  title: { ...theme.textStyles.h3, color: theme.colors.textPrimary },
  preview: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textPrimary,
    backgroundColor: theme.colors.background,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing[3],
  },
  row: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const },
  rowLabel: { ...theme.textStyles.body, color: theme.colors.textPrimary, flex: 1 },
  hint: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary },
});
