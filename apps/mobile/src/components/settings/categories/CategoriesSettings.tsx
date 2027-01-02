import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Switch,
  Platform,
} from 'react-native';
import { showAlert } from '@/utils/alert';
import { SheetDialog } from '@/components/SheetDialog';
import { Ionicons } from '@expo/vector-icons';
import { CategoryIcon } from '@/components/CategoryIcon';
import { useTranslation } from 'react-i18next';
import { useCategoryStore } from '@/stores/categoryStore';
import { useAccountStore } from '@/stores/accountStore';
import { LoadGate } from '@/components/shared/LoadGate';
import { useListLoad } from '@/features/loading/useListLoad';
import { useTheme, useStyles, type Theme } from '@/theme';
import { readableOn } from '@/theme/deriveAccent';
import type { Category } from '@budget/shared-types';
import { sortCategoriesAsTree } from '@budget/shared-utils';
import { eligibleParents, hasLiveChildren } from '@/features/categories/parentCandidates';
import { categoryEditPayload } from '@/features/categories/categoryEditPayload';
import { categoryLabel } from '@/utils/entityLabel';
import { SettingsScreenScroll } from '../SettingsScreenScroll';
import {
  CategoryDragList,
  CategoryDragScope,
  type CategoryRowTouch,
  type CategoryTreeItem,
} from './CategoryDragList';
import { fontFamilies } from '@/theme/typography';
import { Button } from '@/components/shared/Button';
import { CategoryMergeSheet } from './CategoryMergeSheet';
import { ArchivedCategories } from './ArchivedCategories';
import { useCategoryArchive } from './useCategoryArchive';
import { ContextHint } from '@/components/shared/ContextHint';
import { useSimilarCategoriesHint } from '@/features/contextHints/useSimilarCategoriesHint';
import { useUnusedCategoryHint } from '@/features/contextHints/useUnusedCategoryHint';
import { pickScreenSlot } from '@/features/contextHints/pickScreenSlot';
import type { HintSlot } from '@/features/contextHints/hintTypes';

/** One hint per screen: H4 above the list ranks above H11 under a row. */
const CATEGORIES_SLOT_ORDER: readonly HintSlot[] = ['categoriesList', 'categoryRow'];


import { CATEGORY_SHEET_TITLE_ID, PRESET_COLORS, PRESET_ICONS } from './constants';

/**
 * The categories screen's body: the expense and income category lists, plus
 * the sheet that creates and edits one.
 *
 * Lifted out of `app/settings/categories.tsx` unchanged so the desktop settings
 * shell can host it — `src/` may not import from `app/`, so a route file is not
 * somewhere a pane can render from. The route is now a thin wrapper around
 * `SettingsRoute`, which is the one file that decides mobile vs desktop.
 *
 * Two differences from the original body, both mechanical and both required by
 * that hosting: the outer `SafeAreaView` is gone (`SettingsScreenFrame` supplies
 * it on the full-page path, with the same `edges={[]}` and the same background),
 * and the root `ScrollView` is `SettingsScreenScroll` — the same `ScrollView`
 * full-page, a plain `View` in a pane, because the shell owns the page scroll
 * and a nested scroller would be the second scrollbar the language forbids.
 *
 * **The root here was a bare `ScrollView`, not a `KeyboardAwareScreen`.** The
 * `KeyboardAvoidingScreen` this file imports wraps the *modal*, not the page,
 * so it is untouched and `SettingsScreenKeyboardScroll` — written for
 * `security`, whose root really is one — is deliberately not used. Which
 * wrapper a screen reaches for is a fact about that screen, read from it.
 *
 * The `Modal` stays a sibling of the scroller rather than moving inside it, as
 * it is today: `SettingsScreenFrame`'s `SafeAreaView` wraps both, so the
 * full-page tree is the one the phone renders now.
 *
 * **This screen no longer reads a safe-area inset at all.** It used to hold
 * `useSafeAreaInsets()` for its own bottom-anchored `Modal`, with a note here
 * saying that was deliberately not `useSettingsPane().bottomInset` — true at
 * the time, and superseded: the sheet is now a `SheetDialog`, which owns both
 * the inset (ABA-483's rule, in one place rather than nine) and the desktop
 * chrome. `useSettingsPane().bottomInset` is still the wrong number for it,
 * and still not what is used; the right one is simply no longer this screen's
 * to compose.
 */
export function CategoriesSettings() {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const canEdit = useAccountStore((s) => s.canEdit());
  const {
    getExpenseCategories,
    getIncomeCategories,
    deleteCategory,
    createCategory,
    updateCategory,
  } = useCategoryStore();
  const loadCategories = useCategoryStore((s) => s.loadCategories);
  const status = useListLoad('categories', loadCategories);

  const expenseCategories = getExpenseCategories();
  const incomeCategories = getIncomeCategories();
  // Expense rows render as a tree, children indented under their parent.
  const expenseTree = sortCategoriesAsTree(expenseCategories);
  const incomeTree = sortCategoriesAsTree(incomeCategories);

  // Modal state
  const [modalVisible, setModalVisible] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [modalType, setModalType] = useState<'expense' | 'income'>('expense');
  const [name, setName] = useState('');
  // What the edit form opened with (the DISPLAY name). `name` is sent only when
  // the text differs from this - see categoryEditPayload.
  const [prefilledName, setPrefilledName] = useState('');
  const [selectedColor, setSelectedColor] = useState(PRESET_COLORS[0]);
  const [selectedIcon, setSelectedIcon] = useState<string | undefined>(undefined);
  const [isSaving, setIsSaving] = useState(false);
  const [selectedParentId, setSelectedParentId] = useState<string | undefined>(undefined);
  const [parentListOpen, setParentListOpen] = useState(false);
  // "Count as a fixed cost" (ABA-777) — an account-level list, saved apart
  // from the category itself; expense categories only.
  const fixedCategoryIds = useAccountStore((s) => s.currentAccount()?.fixedCategoryIds);
  const setCategoryFixed = useAccountStore((s) => s.setCategoryFixed);
  const [isFixed, setIsFixed] = useState(false);
  // A lifted row freezes the page scroll (phone); a plain swipe still scrolls.
  const [dragging, setDragging] = useState(false);
  // "Merge into…" (ABA-915): the category being merged away, or null.
  const [mergeSource, setMergeSource] = useState<Category | null>(null);

  // H4 (context hints): a pair of look-alike categories, offered as a merge above the list.
  const similarHint = useSimilarCategoriesHint({ slot: 'categoriesList' });

  // H11 (context hints): an unused category, offered as a merge under its own row.
  const rowOrderKey = [...expenseTree, ...incomeTree].map((i) => i.category.id).join('|');
  const rowOrder = useMemo(() => (rowOrderKey ? rowOrderKey.split('|') : []), [rowOrderKey]);
  const unusedHintSuppressed =
    pickScreenSlot(CATEGORIES_SLOT_ORDER, { categoriesList: similarHint.view !== null, categoryRow: true }) !==
    'categoryRow';
  const unusedHint = useUnusedCategoryHint(rowOrder, unusedHintSuppressed);

  const { confirmArchive, restore } = useCategoryArchive();

  const openMerge = (category: Category) => {
    if (!canEdit) return;
    setMergeSource(category);
  };

  // A category with children cannot itself get a parent, so the row is hidden
  // for it entirely. Parents are always of the edited category's own type.
  // Archived rows included: an archived subcategory still counts as a child.
  const allCategories = useCategoryStore((s) => s.categories);
  const sameTypeCategories = allCategories.filter((c) => c.type === modalType);
  const parentOptions = eligibleParents(sameTypeCategories, editingCategory, modalType);
  const showParentRow =
    !(editingCategory && hasLiveChildren(sameTypeCategories, editingCategory.id)) &&
    parentOptions.length > 0;
  const selectedParent = parentOptions.find((c) => c.id === selectedParentId);

  const openCreateModal = (type: 'expense' | 'income') => {
    setEditingCategory(null);
    setModalType(type);
    setName('');
    setSelectedColor(PRESET_COLORS[0]);
    setSelectedIcon(undefined);
    setSelectedParentId(undefined);
    setParentListOpen(false);
    setIsFixed(false);
    setModalVisible(true);
  };

  const openEditModal = (category: Category) => {
    setEditingCategory(category);
    setModalType(category.type as 'expense' | 'income');
    const shown = categoryLabel(category);
    setName(shown);
    setPrefilledName(shown);
    setSelectedColor(category.color || PRESET_COLORS[0]);
    setSelectedIcon(category.icon || undefined);
    setSelectedParentId(category.parentId || undefined);
    setParentListOpen(false);
    setIsFixed((fixedCategoryIds ?? []).includes(category.id));
    setModalVisible(true);
  };

  const closeModal = () => {
    setModalVisible(false);
    setEditingCategory(null);
    setName('');
    setSelectedColor(PRESET_COLORS[0]);
    setSelectedIcon(undefined);
    setSelectedParentId(undefined);
    setParentListOpen(false);
  };

  const handleSave = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      showAlert(t('common.error'), t('categoryCreate.nameRequired'));
      return;
    }

    setIsSaving(true);
    try {
      const wasFixed = editingCategory ? (fixedCategoryIds ?? []).includes(editingCategory.id) : false;
      if (editingCategory) {
        const parentChanged =
          showParentRow && (selectedParentId ?? null) !== (editingCategory.parentId ?? null);
        await updateCategory(
          editingCategory.id,
          categoryEditPayload({
            prefilledName,
            typedName: trimmed,
            color: selectedColor,
            icon: selectedIcon,
            // Only sent when the user changed it; `null` clears the parent.
            parentChanged,
            parentId: selectedParentId ?? null,
          }),
        );
        if (modalType === 'expense' && isFixed !== wasFixed) {
          await setCategoryFixed(editingCategory.id, isFixed);
        }
      } else {
        const created = await createCategory(
          trimmed,
          modalType,
          selectedIcon,
          selectedColor,
          showParentRow ? selectedParentId : undefined,
        );
        const createdId = (created as { id?: string } | undefined)?.id;
        if (modalType === 'expense' && isFixed && createdId) {
          await setCategoryFixed(createdId, true);
        }
      }
      closeModal();
    } catch (error: any) {
      // A name clash is the one save failure the user can actually act on, so
      // it gets its own message — and a clash against a category they deleted
      // is worded differently, because they will look for it and find nothing.
      if (error?.status === 409) {
        showAlert(
          t('common.error'),
          error?.details?.conflictIsDeleted
            ? t('categories.nameTakenByDeleted', { name: trimmed })
            : t('categories.nameTaken', { name: trimmed }),
        );
      } else if (error?.status === 400 && showParentRow) {
        showAlert(t('common.error'), t('categories.parentInvalid'));
      } else {
        showAlert(t('common.error'), t('errors.saveFailed'));
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = (category: Category) => {
    showAlert(
      t('categories.deleteConfirmTitle'),
      t('categories.deleteConfirmMessage', { name: categoryLabel(category) }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('categories.delete'),
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteCategory(category.id);
              showAlert(t('categories.deleteSuccess'));
            } catch (error: any) {
              if (error?.status === 409) {
                const d = error.details || {};
                // Not a dead end (ABA-915): the way to delete a category that
                // still has records is to merge it into another one.
                showAlert(
                  t('common.error'),
                  `${t('categories.deleteErrorHasRecords', {
                    expenses: d.expenses || 0,
                    incomes: d.incomes || 0,
                    budgets: d.budgets || 0,
                    other: (d.budgetCategories || 0) + (d.splits || 0) + (d.children || 0),
                  })}\n\n${t('categories.merge.deleteHint')}`,
                  [
                    { text: t('common.cancel'), style: 'cancel' },
                    { text: t('categories.archive.action'), onPress: () => confirmArchive(category) },
                    { text: t('categories.merge.action'), onPress: () => openMerge(category) },
                  ],
                );
              } else {
                showAlert(t('common.error'), error?.message || t('common.error'));
              }
            }
          },
        },
      ],
    );
  };

  const renderCategory = ({ category, depth }: CategoryTreeItem, touch: CategoryRowTouch) => (
    <View>
      <View style={[styles.row, depth === 1 && styles.childRow]}>
        <TouchableOpacity
          style={styles.rowContent}
          onPress={touch.onPress}
          onLongPress={touch.onLongPress}
          onPressOut={touch.onPressOut}
          delayLongPress={touch.delayLongPress}
          activeOpacity={canEdit ? 0.7 : 1}
        >
          <View style={[styles.colorDot, { backgroundColor: category.color || theme.colors.textTertiary }]} />
          <CategoryIcon
            icon={category.icon}
            size={20}
            color={theme.colors.textSecondary}
            style={styles.icon}
          />
          <View style={styles.nameContainer}>
            <Text style={styles.name}>{categoryLabel(category)}</Text>
            {category.isSystem && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{t('categories.system')}</Text>
              </View>
            )}
          </View>
        </TouchableOpacity>
        {canEdit && (
          <TouchableOpacity onPress={() => handleDelete(category)} hitSlop={8}>
            <Ionicons name="trash-outline" size={20} color={theme.colors.danger} />
          </TouchableOpacity>
        )}
      </View>
      {unusedHint.view && unusedHint.view.anchorId === category.id && (
        <View style={[styles.rowHint, depth === 1 && styles.childRow]}>
          <ContextHint
            variant="inline"
            text={unusedHint.view.text}
            actionLabel={unusedHint.view.actionLabel}
            onAction={() => unusedHint.view && openMerge(unusedHint.view.category)}
            onDismiss={unusedHint.view.onDismiss}
          />
        </View>
      )}
    </View>
  );

  const renderSection = (
    title: string,
    items: CategoryTreeItem[],
    type: 'expense' | 'income',
  ) => (
    <>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {canEdit && (
          <TouchableOpacity onPress={() => openCreateModal(type)} hitSlop={8}>
            <Ionicons name="add-circle-outline" size={24} color={theme.colors.primary} />
          </TouchableOpacity>
        )}
      </View>
      {canEdit && items.length > 0 && (
        <Text style={styles.dragHint}>{t('categories.dragHint')}</Text>
      )}
      <View style={styles.card}>
        {items.length === 0 && status !== 'ready' ? (
          <LoadGate failed={status === 'failed'} onRetry={() => void loadCategories()} rows={3} />
        ) : items.length === 0 ? (
          <Text style={styles.empty}>{t('categories.empty')}</Text>
        ) : (
          <CategoryDragList
            type={type}
            tree={items}
            canEdit={canEdit}
            onRowPress={openEditModal}
            renderRow={renderCategory}
            remeasureKey={unusedHint.view ? `hint:${unusedHint.view.anchorId}` : ''}
          />
        )}
      </View>
    </>
  );

  return (
    <>
      <CategoryDragScope onDraggingChange={setDragging}>
        <SettingsScreenScroll
          style={styles.scrollView}
          contentContainerStyle={styles.content}
          scrollEnabled={!dragging}
        >
          {similarHint.view && (
            <View style={styles.hint}>
              <ContextHint
                text={similarHint.view.text}
                actionLabel={similarHint.view.actionLabel}
                onAction={similarHint.view.onAction}
                onDismiss={similarHint.view.onDismiss}
              />
            </View>
          )}
          {renderSection(t('categories.expenseCategories'), expenseTree, 'expense')}
          {renderSection(t('categories.incomeCategories'), incomeTree, 'income')}
          <ArchivedCategories canEdit={canEdit} onRestore={restore} />
        </SettingsScreenScroll>
      </CategoryDragScope>

      <SheetDialog
        visible={modalVisible}
        onClose={closeModal}
        titleId={CATEGORY_SHEET_TITLE_ID}
        keyboardAvoiding
        padBottom={theme.spacing[4]}
        insetFloor={theme.spacing[6]}
        scrimColor="rgba(0,0,0,0.4)"
      >
        <Text nativeID={CATEGORY_SHEET_TITLE_ID} style={styles.modalTitle}>
          {editingCategory ? t('categories.edit') : t('categories.add')}
        </Text>

        <TextInput
          style={styles.input}
          value={name}
          onChangeText={setName}
          placeholder={t('categoryCreate.namePlaceholder')}
          placeholderTextColor={theme.colors.textTertiary}
          autoFocus
          maxLength={50}
        />

        <Text style={[styles.modalTitle, styles.sectionLabel]}>
          {t('categories.iconLabel')}
        </Text>

        <View style={styles.iconGrid}>
          {PRESET_ICONS.map((emoji) => {
            const isSelected = selectedIcon === emoji;
            return (
              <TouchableOpacity
                key={emoji}
                style={[
                  styles.iconCircle,
                  { backgroundColor: theme.colors.surfaceSecondary },
                  isSelected && [
                    styles.colorCircleSelected,
                    { borderColor: theme.colors.primary },
                  ],
                ]}
                onPress={() => setSelectedIcon(isSelected ? undefined : emoji)}
              >
                <Text style={styles.iconEmoji}>{emoji}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {showParentRow && (
          <View style={styles.parentBlock}>
            <TouchableOpacity
              style={styles.parentRow}
              onPress={() => setParentListOpen((o) => !o)}
              accessibilityRole="button"
              accessibilityState={{ expanded: parentListOpen }}
            >
              <Text style={styles.parentLabel}>{t('categories.parent')}</Text>
              <Text style={styles.parentValue} numberOfLines={1}>
                {selectedParent ? categoryLabel(selectedParent) : t('categories.parentNone')}
              </Text>
              <Ionicons
                name={parentListOpen ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={theme.colors.textTertiary}
              />
            </TouchableOpacity>
            {parentListOpen && (
              <ScrollView style={styles.parentList} nestedScrollEnabled>
                {[undefined, ...parentOptions].map((opt) => {
                  const isSel = opt?.id === selectedParentId;
                  return (
                    <TouchableOpacity
                      key={opt?.id ?? 'none'}
                      style={styles.parentOption}
                      onPress={() => {
                        setSelectedParentId(opt?.id);
                        setParentListOpen(false);
                      }}
                    >
                      <Text style={[styles.parentOptionText, isSel && { color: theme.colors.primary }]}>
                        {opt ? categoryLabel(opt) : t('categories.parentNone')}
                      </Text>
                      {isSel && <Ionicons name="checkmark" size={16} color={theme.colors.primary} />}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}
            <Text style={styles.parentHint}>{t('categories.parentHint')}</Text>
          </View>
        )}

        {modalType === 'expense' && (
          <View style={styles.fixedRow}>
            <View style={styles.fixedText}>
              <Text style={styles.parentLabel}>{t('categories.countAsFixed')}</Text>
              <Text style={styles.parentHint}>{t('categories.countAsFixedHint')}</Text>
            </View>
            <Switch
              value={isFixed}
              onValueChange={setIsFixed}
              accessibilityLabel={t('categories.countAsFixed')}
              trackColor={{ true: theme.colors.primary, false: theme.colors.border }}
            />
          </View>
        )}

        <View style={styles.colorGrid}>
          {PRESET_COLORS.map((color) => (
            <TouchableOpacity
              key={color}
              style={[
                styles.colorCircle,
                { backgroundColor: color },
                selectedColor === color && styles.colorCircleSelected,
              ]}
              onPress={() => setSelectedColor(color)}
            >
              {selectedColor === color && (
                <Ionicons name="checkmark" size={16} color={readableOn(selectedColor)} />
              )}
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.actions}>
          <TouchableOpacity style={styles.cancelButton} onPress={closeModal}>
            <Text style={styles.cancelText}>{t('common.cancel')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.saveButton, isSaving && styles.saveButtonDisabled]}
            onPress={handleSave}
            disabled={isSaving}
          >
            <Text style={styles.saveText}>
              {editingCategory ? t('categories.save') : t('categoryCreate.create')}
            </Text>
          </TouchableOpacity>
        </View>

        {editingCategory && canEdit && (
          <Button
            label={t('categories.merge.action')}
            variant="ghost"
            icon="git-merge-outline"
            onPress={() => {
              const source = editingCategory;
              closeModal();
              // iOS cannot present a Modal while another is still animating out.
              setTimeout(() => openMerge(source), Platform.OS === 'ios' ? 450 : 0);
            }}
            style={styles.mergeButton}
            testID="category-merge-open"
          />
        )}
        {editingCategory && canEdit && (
          <Button
            label={t('categories.archive.action')}
            variant="ghost"
            icon="archive-outline"
            onPress={() => {
              const target = editingCategory;
              closeModal();
              // iOS cannot present an alert while a Modal is still animating out.
              setTimeout(() => confirmArchive(target), Platform.OS === 'ios' ? 450 : 0);
            }}
            testID="category-archive"
          />
        )}
      </SheetDialog>

      <CategoryMergeSheet
        source={mergeSource}
        onClose={() => setMergeSource(null)}
        onMerged={unusedHint.onMerged}
      />
      <CategoryMergeSheet {...similarHint.mergeSheet} />
    </>
  );
}

const createStyles = (theme: Theme) => ({
  fixedRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
    marginBottom: theme.spacing[3],
  },
  fixedText: {
    flex: 1,
  },
  scrollView: { flex: 1 },
  hint: { marginTop: theme.spacing[2] },
  rowHint: { paddingTop: theme.spacing[1], paddingBottom: theme.spacing[1] },
  content: { padding: theme.spacing[4], paddingBottom: theme.spacing[10] },
  sectionHeader: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    marginBottom: theme.spacing[2],
    marginTop: theme.spacing[4],
  },
  sectionTitle: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textSecondary,
  },
  dragHint: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textTertiary,
    marginBottom: theme.spacing[2],
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[4],
  },
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingVertical: theme.spacing[1],
  },
  childRow: { paddingLeft: theme.spacing[6] },
  parentBlock: { marginBottom: theme.spacing[4] },
  parentRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.lg,
    paddingVertical: theme.spacing[3],
    paddingHorizontal: theme.spacing[4],
  },
  parentLabel: { ...theme.textStyles.body, color: theme.colors.textSecondary },
  parentValue: {
    ...theme.textStyles.body,
    flex: 1,
    textAlign: 'right' as const,
    color: theme.colors.textPrimary,
  },
  parentList: {
    marginTop: theme.spacing[1],
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    maxHeight: 220,
  },
  parentOption: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingVertical: theme.spacing[3],
    paddingHorizontal: theme.spacing[4],
  },
  parentOptionText: { ...theme.textStyles.body, color: theme.colors.textPrimary },
  parentHint: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textTertiary,
    marginTop: theme.spacing[1],
  },
  rowContent: {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
  },
  colorDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  icon: { marginLeft: theme.spacing[2] },
  nameContainer: {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    marginLeft: theme.spacing[2],
    gap: theme.spacing[2],
  },
  name: { ...theme.textStyles.body, color: theme.colors.textPrimary },
  badge: {
    backgroundColor: theme.colors.primary + '20',
    paddingHorizontal: theme.spacing[2],
    paddingVertical: 2,
    borderRadius: theme.borderRadius.sm,
  },
  badgeText: { ...theme.textStyles.bodySm, color: theme.colors.primary, fontSize: 10 },
  empty: {
    ...theme.textStyles.body,
    color: theme.colors.textTertiary,
    textAlign: 'center' as const,
    paddingVertical: theme.spacing[4],
  },
  modalTitle: {
    ...theme.textStyles.h3,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[4],
  },
  input: {
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[4],
    fontFamily: fontFamilies.regular,
    fontSize: 16,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[4],
  },
  colorGrid: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing[2.5],
    marginBottom: theme.spacing[4],
  },
  iconGrid: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing[2],
    marginBottom: theme.spacing[4],
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  iconEmoji: {
    fontFamily: fontFamilies.regular,
    fontSize: 22,
  },
  sectionLabel: {
    fontSize: 14,
    marginBottom: theme.spacing[2],
  },
  colorCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  colorCircleSelected: {
    borderWidth: 3,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 4,
  },
  actions: {
    flexDirection: 'row' as const,
    gap: theme.spacing[3],
  },
  mergeButton: {
    marginTop: theme.spacing[3],
  },
  cancelButton: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: theme.spacing[3.5],
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  cancelText: {
    fontSize: 16,
    fontFamily: fontFamilies.medium,
    color: theme.colors.textSecondary,
  },
  saveButton: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: theme.spacing[3.5],
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.primary,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveText: {
    fontSize: 16,
    fontFamily: fontFamilies.semiBold,
    color: theme.colors.textInverse,
  },
});
