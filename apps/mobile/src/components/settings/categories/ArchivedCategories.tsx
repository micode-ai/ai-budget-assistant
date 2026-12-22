import React from 'react';
import { View, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Category } from '@budget/shared-types';
import { useCategoryStore } from '@/stores/categoryStore';
import { useStyles, type Theme } from '@/theme';
import { CategoryIcon } from '@/components/CategoryIcon';
import { Button } from '@/components/shared/Button';
import { categoryLabel } from '@/utils/entityLabel';

interface Props {
  canEdit: boolean;
  onRestore: (category: Category) => void;
}

/** The archived categories of the account, with Restore. Nothing when there are none. */
export function ArchivedCategories({ canEdit, onRestore }: Props) {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  const categories = useCategoryStore((s) => s.categories);
  const archived = categories.filter((c) => c.isArchived && !c.isDeleted);
  if (archived.length === 0) return null;

  return (
    <>
      <Text style={styles.title}>{t('categories.archive.section')}</Text>
      <Text style={styles.hint}>{t('categories.archive.sectionHint')}</Text>
      <View style={styles.card}>
        {archived.map((category) => (
          <View key={category.id} style={styles.row}>
            <View style={[styles.colorDot, category.color ? { backgroundColor: category.color } : null]} />
            <CategoryIcon icon={category.icon} size={20} color={styles.name.color} />
            <Text style={styles.name} numberOfLines={1}>
              {categoryLabel(category)}
            </Text>
            {canEdit && (
              <Button
                label={t('categories.archive.restore')}
                variant="ghost"
                onPress={() => onRestore(category)}
                testID={`category-restore-${category.id}`}
              />
            )}
          </View>
        ))}
      </View>
    </>
  );
}

const createStyles = (theme: Theme) => ({
  title: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textSecondary,
    marginTop: theme.spacing[4],
    marginBottom: theme.spacing[1],
  },
  hint: { ...theme.textStyles.bodySm, color: theme.colors.textTertiary, marginBottom: theme.spacing[2] },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[4],
  },
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    paddingVertical: theme.spacing[1],
  },
  colorDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: theme.colors.textTertiary },
  name: { ...theme.textStyles.body, flex: 1, color: theme.colors.textSecondary },
});
