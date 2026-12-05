import React, { useMemo, useState } from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import type { Category } from '@budget/shared-types';
import { sortCategoriesAsTree } from '@budget/shared-utils';
import { SheetDialog } from '@/components/SheetDialog';
import { Button } from '@/components/shared/Button';
import { CategoryIcon } from '@/components/CategoryIcon';
import { useIsDesktopWeb } from '@/components/webLayout.constants';
import { useCategoryStore } from '@/stores/categoryStore';
import { mergeTargets, initialMergeTargetId, CategoryMergeError } from '@/features/categories/categoryMerge';
import { refreshAfterCategoryMerge } from '@/features/categories/refreshAfterCategoryMerge';
import { categoryLabel } from '@/utils/entityLabel';
import { showAlert } from '@/utils/alert';
import { useTheme, useStyles, type Theme } from '@/theme';

const MERGE_SHEET_TITLE_ID = 'category-merge-sheet-title';

interface CategoryMergeSheetProps {
  /** The category to merge away; `null` hides the sheet. */
  source: Category | null;
  onClose: () => void;
  /**
   * Opens straight on the confirm step with this target (H4, "similar categories"). "Back" still
   * leads to the picker, so the user can choose another. Ignored when it is not a valid target
   * (deleted, another type, the source itself). Absent = the picker, as before.
   */
  target?: Category | null;
  /** Called on the success path only, after the merge and before `onClose`. */
  onMerged?: (source: Category, target: Category) => void;
}

/**
 * "Merge into…" (ABA-915): pick a same-type category, confirm, and the server
 * moves every transaction, budget limit and subcategory into it and deletes
 * the source.
 *
 * One component for both layouts: `SheetDialog` is a bottom sheet on a phone
 * (owning the `insets.bottom` rule) and a centred dialog at >= 1024 on web, so
 * the settings desktop pane gets the same flow with no second implementation.
 */
export function CategoryMergeSheet({ source, onClose, target: preselected, onMerged }: CategoryMergeSheetProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const isDesktop = useIsDesktopWeb();
  const categories = useCategoryStore((s) => s.categories);
  const mergeCategory = useCategoryStore((s) => s.mergeCategory);

  const targets = useMemo(
    () => sortCategoriesAsTree(mergeTargets(categories, source)).map((item) => item.category),
    [categories, source],
  );

  const [targetId, setTargetId] = useState<string | null>(() => initialMergeTargetId(targets, preselected));
  const [busy, setBusy] = useState(false);

  // Each opening starts at the picker, or at the confirm step for a preselected target. Reset
  // during render (not in an effect) so a preselected opening never flashes the picker first.
  const openKey = source ? `${source.id}>${preselected?.id ?? ''}` : null;
  const [openedFor, setOpenedFor] = useState(openKey);
  if (openKey !== openedFor) {
    setOpenedFor(openKey);
    setTargetId(initialMergeTargetId(targets, preselected));
    setBusy(false);
  }
  const target = targets.find((c) => c.id === targetId) ?? null;

  const close = () => {
    if (busy) return;
    onClose();
  };

  const sourceName = source ? categoryLabel(source) : '';
  const targetName = target ? categoryLabel(target) : '';

  const failureMessage = (error: unknown): string => {
    const reason = error instanceof CategoryMergeError ? error.reason : 'failed';
    switch (reason) {
      case 'offline':
        return t('categories.merge.offline');
      case 'system':
        return t('categories.merge.system');
      case 'targetNotSynced':
        return t('categories.merge.targetNotSynced', { target: targetName });
      case 'refused':
        return t('categories.merge.refused');
      default:
        return t('categories.merge.failed');
    }
  };

  const handleMerge = async () => {
    if (!source || !target) return;
    setBusy(true);
    try {
      await mergeCategory(source.id, target.id);
      refreshAfterCategoryMerge();
      setBusy(false);
      onMerged?.(source, target);
      onClose();
      showAlert(t('categories.merge.success', { source: sourceName, target: targetName }));
    } catch (error) {
      setBusy(false);
      showAlert(t('common.error'), failureMessage(error));
    }
  };

  const List = isDesktop ? View : ScrollView;

  return (
    <SheetDialog visible={!!source} onClose={close} titleId={MERGE_SHEET_TITLE_ID}>
      {target ? (
        <View>
          <Text nativeID={MERGE_SHEET_TITLE_ID} style={styles.title}>
            {t('categories.merge.confirmTitle')}
          </Text>
          <View style={styles.flow}>
            <Text style={styles.flowName} numberOfLines={1}>
              {sourceName}
            </Text>
            <Ionicons name="arrow-forward" size={18} color={theme.colors.textSecondary} />
            <Text style={styles.flowName} numberOfLines={1}>
              {targetName}
            </Text>
          </View>
          <Text style={styles.message}>
            {t('categories.merge.confirmMessage', { source: sourceName, target: targetName })}
          </Text>
          <View style={styles.actions}>
            <Button
              label={t('categories.merge.back')}
              variant="secondary"
              onPress={() => setTargetId(null)}
              disabled={busy}
              style={styles.actionButton}
            />
            <Button
              label={t('categories.merge.confirm')}
              variant="danger"
              onPress={handleMerge}
              loading={busy}
              style={styles.actionButton}
              testID="category-merge-confirm"
            />
          </View>
        </View>
      ) : (
        <View>
          <Text nativeID={MERGE_SHEET_TITLE_ID} style={styles.title}>
            {t('categories.merge.title', { name: sourceName })}
          </Text>
          <Text style={styles.hint}>{t('categories.merge.pickHint')}</Text>
          {targets.length === 0 ? (
            <Text style={styles.empty}>{t('categories.merge.noTargets')}</Text>
          ) : (
            <List style={isDesktop ? undefined : styles.list}>
              {targets.map((c) => (
                <TouchableOpacity
                  key={c.id}
                  style={[styles.option, c.parentId ? styles.childOption : null]}
                  onPress={() => setTargetId(c.id)}
                  accessibilityRole="button"
                  testID={`category-merge-target-${c.id}`}
                >
                  <View style={[styles.colorDot, { backgroundColor: c.color || theme.colors.textTertiary }]} />
                  <CategoryIcon icon={c.icon} size={18} color={theme.colors.textSecondary} style={styles.icon} />
                  <Text style={styles.optionText} numberOfLines={1}>
                    {categoryLabel(c)}
                  </Text>
                  <Ionicons name="chevron-forward" size={16} color={theme.colors.textTertiary} />
                </TouchableOpacity>
              ))}
            </List>
          )}
          <Button
            label={t('common.cancel')}
            variant="secondary"
            onPress={close}
            style={styles.cancel}
          />
        </View>
      )}
    </SheetDialog>
  );
}

const createStyles = (theme: Theme) => ({
  title: {
    ...theme.textStyles.h3,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[2],
  },
  hint: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing[3],
  },
  empty: {
    ...theme.textStyles.body,
    color: theme.colors.textTertiary,
    paddingVertical: theme.spacing[4],
    textAlign: 'center' as const,
  },
  list: {
    maxHeight: 360,
  },
  option: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingVertical: theme.spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    minHeight: 44,
  },
  childOption: {
    paddingLeft: theme.spacing[6],
  },
  colorDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  icon: {
    marginLeft: theme.spacing[2],
  },
  optionText: {
    ...theme.textStyles.body,
    flex: 1,
    marginLeft: theme.spacing[2],
    color: theme.colors.textPrimary,
  },
  flow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    marginVertical: theme.spacing[3],
  },
  flowName: {
    ...theme.textStyles.bodyLargeSemiBold,
    color: theme.colors.textPrimary,
    flexShrink: 1,
  },
  message: {
    ...theme.textStyles.body,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing[5],
  },
  actions: {
    flexDirection: 'row' as const,
    gap: theme.spacing[3],
  },
  actionButton: {
    flex: 1,
  },
  cancel: {
    marginTop: theme.spacing[4],
  },
});
