import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Modal, ScrollView, Switch } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import type { ImportRow, ImportTargetAccount } from '@budget/shared-types';
import { useTheme, useStyles, type Theme } from '@/theme';
import { Button } from '@/components/shared/Button';
import { isRecordedIn, targetIn, type RowTarget } from '@/features/import/accountSplit';
import { displayCategoryName } from '@/utils/categoryDisplayName';

interface Props {
  row: ImportRow;
  target: RowTarget;
  accounts: readonly ImportTargetAccount[];
  /** Rows of the same payee in this statement. */
  payeeCount: number;
  onSave: (target: RowTarget, wholePayee: boolean) => void;
  onClose: () => void;
}

/** Bottom sheet: the account a statement line goes to, and its category there. */
export default function ImportRowTargetSheet({ row, target, accounts, payeeCount, onSave, onClose }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState(target);
  const [wholePayee, setWholePayee] = useState(payeeCount > 1);
  const account = accounts.find((a) => a.id === draft.accountId) ?? accounts[0];
  const recorded = isRecordedIn(row, draft.accountId);

  const chip = (key: string, label: string, selected: boolean, onPress: () => void) => (
    <TouchableOpacity
      key={key}
      style={[styles.chip, selected && styles.chipSelected]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]} numberOfLines={1}>
        {label}
      </Text>
    </TouchableOpacity>
  );

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={onClose}
          accessibilityLabel={t('common.cancel')}
        />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 24) + 16 }]}>
          <Text style={styles.title} numberOfLines={2}>
            {row.merchant || row.description}
          </Text>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.body}>
            {accounts.length > 1 && (
              <>
                <Text style={styles.label}>{t('bankImport.accounts.account')}</Text>
                <View style={styles.chips}>
                  {accounts.map((a) =>
                    chip(a.id, a.name, a.id === draft.accountId, () => setDraft(targetIn(row, a.id))),
                  )}
                </View>
                {recorded && (
                  <Text style={styles.warning}>
                    {t('bankImport.accounts.alreadyIn', {
                      account: account.name,
                      interpolation: { escapeValue: false },
                    })}
                  </Text>
                )}
              </>
            )}
            <Text style={styles.label}>{t('bankImport.accounts.category')}</Text>
            <View style={styles.chips}>
              {account.categories
                .filter((c) => c.type === row.kind)
                .map((c) =>
                  chip(c.id, displayCategoryName(c), c.id === draft.categoryId, () =>
                    setDraft({ accountId: draft.accountId, categoryId: c.id }),
                  ),
                )}
            </View>
          </ScrollView>
          {payeeCount > 1 && (
            <View style={styles.applyRow}>
              <Text style={styles.applyText}>{t('bankImport.accounts.applyToAll', { count: payeeCount })}</Text>
              <Switch
                value={wholePayee}
                onValueChange={setWholePayee}
                trackColor={{ true: theme.colors.primary, false: theme.colors.border }}
                accessibilityLabel={t('bankImport.accounts.applyToAll', { count: payeeCount })}
              />
            </View>
          )}
          <Button label={t('common.save')} onPress={() => onSave(draft, wholePayee)} />
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (theme: Theme) => ({
  overlay: { flex: 1, justifyContent: 'flex-end' as const },
  backdrop: {
    position: 'absolute' as const,
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  sheet: {
    width: '100%' as const,
    maxWidth: 640,
    maxHeight: '85%' as const,
    alignSelf: 'center' as const,
    gap: theme.spacing[3],
    padding: theme.spacing[5],
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.borderRadius['2xl'],
    borderTopRightRadius: theme.borderRadius['2xl'],
  },
  title: { ...theme.textStyles.h3, color: theme.colors.textPrimary },
  scroll: { flexGrow: 0, flexShrink: 1 },
  body: { gap: theme.spacing[2] },
  label: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary },
  chips: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing[2],
    marginBottom: theme.spacing[2],
  },
  chip: {
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.background,
    maxWidth: 260,
  },
  chipSelected: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  chipText: { ...theme.textStyles.bodySm, color: theme.colors.textPrimary },
  chipTextSelected: { color: theme.colors.textInverse },
  warning: { ...theme.textStyles.bodySm, color: theme.colors.warning },
  applyRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing[3],
  },
  applyText: { ...theme.textStyles.bodySm, color: theme.colors.textPrimary, flex: 1 },
});
