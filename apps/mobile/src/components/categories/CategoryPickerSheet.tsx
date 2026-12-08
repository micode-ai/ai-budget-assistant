import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { sortCategoriesAsTree } from '@budget/shared-utils';
import type { Category } from '@budget/shared-types';
import { useTheme, useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';
import { readableOn } from '@/theme/deriveAccent';
import { KeyboardAvoidingScreen as KeyboardAvoidingView } from '@/components/KeyboardAvoidingScreen';
import { CategoryIcon } from '@/components/CategoryIcon';
import { EmptyState } from '@/components/shared/EmptyState';
import { isDesktopWeb } from '@/components/webLayout.constants';
import { getCategoryDisplayName } from '@/utils/categoryDisplayName';
import { filterCategoryTree } from '@/features/categories/frequentCategories';

interface Props {
  visible: boolean;
  categories: Category[];
  selectedId: string;
  onSelect: (id: string) => void;
  onClose: () => void;
  /** Absent = no "New category" row (edit forms never offered one). */
  onCreateNew?: () => void;
}

/**
 * The full, searchable category list behind "All…" (ABA-947). Parents with
 * their subcategories indented beneath. A bottom sheet on the phone (it adds
 * the system nav-bar inset, ABA-483), a centred dialog on desktop web. Esc is
 * handled by RN's Modal — no shortcut is registered here.
 */
export function CategoryPickerSheet({
  visible,
  categories,
  selectedId,
  onSelect,
  onClose,
  onCreateNew,
}: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const desktop = isDesktopWeb(width);
  const [query, setQuery] = useState('');

  const rows = useMemo(
    () =>
      filterCategoryTree(sortCategoriesAsTree(categories), query, (c) =>
        getCategoryDisplayName(c, t),
      ),
    [categories, query, t],
  );

  const close = () => {
    setQuery('');
    onClose();
  };
  const select = (id: string) => {
    setQuery('');
    onSelect(id);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType={desktop ? 'fade' : 'slide'}
      onRequestClose={close}
    >
      <KeyboardAvoidingView style={[styles.overlay, desktop && styles.overlayDesktop]}>
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={close}
          accessibilityLabel={t('common.cancel')}
        />
        <View
          style={[
            desktop ? styles.dialog : styles.sheet,
            !desktop && { paddingBottom: theme.spacing[4] + insets.bottom },
          ]}
        >
          {!desktop && <View style={styles.handle} />}
          <View style={styles.header}>
            <Text style={styles.title}>{t('categoryPicker.title')}</Text>
            <TouchableOpacity onPress={close} hitSlop={8} accessibilityLabel={t('common.cancel')}>
              <Ionicons name="close" size={22} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={styles.searchBox}>
            <Ionicons name="search" size={16} color={theme.colors.textTertiary} />
            <TextInput
              style={styles.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder={t('categoryPicker.searchPlaceholder')}
              placeholderTextColor={theme.colors.textTertiary}
              autoCorrect={false}
              returnKeyType="search"
            />
          </View>

          <ScrollView
            style={styles.list}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {rows.length === 0 ? (
              <EmptyState
                icon="search-outline"
                title={t('categoryPicker.noResults')}
                action={
                  onCreateNew
                    ? { label: t('categoryPicker.newCategory'), onPress: onCreateNew }
                    : undefined
                }
              />
            ) : (
              rows.map(({ category: cat, depth }) => {
                const selected = cat.id === selectedId;
                const color = cat.color || theme.colors.primary;
                return (
                  <TouchableOpacity
                    key={cat.id}
                    style={[
                      styles.row,
                      depth === 1 && styles.childRow,
                      selected && { backgroundColor: theme.colors.surfaceSecondary },
                    ]}
                    onPress={() => select(cat.id)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                  >
                    <View style={[styles.iconBadge, { backgroundColor: color }]}>
                      <CategoryIcon icon={cat.icon} size={16} color={readableOn(color)} />
                    </View>
                    <Text
                      style={[styles.rowText, selected && styles.rowTextSelected]}
                      numberOfLines={1}
                    >
                      {getCategoryDisplayName(cat, t)}
                    </Text>
                    {selected && (
                      <Ionicons name="checkmark" size={20} color={theme.colors.primary} />
                    )}
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>

          {onCreateNew && rows.length > 0 && (
            <TouchableOpacity style={styles.newRow} onPress={onCreateNew}>
              <Ionicons name="add-circle-outline" size={20} color={theme.colors.primary} />
              <Text style={styles.newRowText}>{t('categoryPicker.newCategory')}</Text>
            </TouchableOpacity>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const createStyles = (theme: Theme) => ({
  overlay: { flex: 1, justifyContent: 'flex-end' as const },
  overlayDesktop: { justifyContent: 'center' as const, alignItems: 'center' as const },
  backdrop: {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  sheet: {
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.borderRadius['2xl'],
    borderTopRightRadius: theme.borderRadius['2xl'],
    paddingTop: theme.spacing[4],
    paddingHorizontal: theme.spacing[4],
    maxHeight: '85%' as const,
  },
  dialog: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius['2xl'],
    padding: theme.spacing[5],
    width: 480,
    maxWidth: '92%' as const,
    maxHeight: '80%' as const,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: theme.colors.border,
    alignSelf: 'center' as const,
    marginBottom: theme.spacing[3],
  },
  header: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    marginBottom: theme.spacing[3],
  },
  title: { ...theme.textStyles.h3, color: theme.colors.textPrimary },
  searchBox: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.lg,
    paddingHorizontal: theme.spacing[3],
    marginBottom: theme.spacing[2],
  },
  searchInput: {
    flex: 1,
    paddingVertical: theme.spacing[3],
    fontFamily: fontFamilies.regular,
    fontSize: 15,
    color: theme.colors.textPrimary,
  },
  list: { flexGrow: 0, flexShrink: 1 },
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
    paddingVertical: theme.spacing[2.5],
    paddingHorizontal: theme.spacing[2],
    borderRadius: theme.borderRadius.lg,
    minHeight: 44,
  },
  childRow: { marginLeft: theme.spacing[6] },
  iconBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  rowText: {
    flex: 1,
    fontFamily: fontFamilies.regular,
    fontSize: 15,
    color: theme.colors.textPrimary,
  },
  rowTextSelected: { fontFamily: fontFamilies.semiBold },
  newRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
    paddingVertical: theme.spacing[3],
    paddingHorizontal: theme.spacing[2],
    marginTop: theme.spacing[1],
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
  },
  newRowText: {
    fontFamily: fontFamilies.medium,
    fontSize: 15,
    color: theme.colors.primary,
  },
});
