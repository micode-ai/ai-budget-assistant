import { useTranslation } from 'react-i18next';
import type { Category } from '@budget/shared-types';
import { useCategoryStore } from '@/stores/categoryStore';
import { CategoryMergeError } from '@/features/categories/categoryMerge';
import { categoryLabel } from '@/utils/entityLabel';
import { showAlert } from '@/utils/alert';

/** Archive (after a confirm) and restore, with the failure wording. */
export function useCategoryArchive() {
  const { t } = useTranslation();
  const setCategoryArchived = useCategoryStore((s) => s.setCategoryArchived);

  const run = async (category: Category, archived: boolean) => {
    try {
      await setCategoryArchived(category.id, archived);
    } catch (error) {
      const reason = error instanceof CategoryMergeError ? error.reason : 'failed';
      showAlert(
        t('common.error'),
        reason === 'offline'
          ? t('categories.archive.offline')
          : reason === 'system'
            ? t('categories.archive.system')
            : t('categories.archive.failed'),
      );
    }
  };

  const confirmArchive = (category: Category) => {
    showAlert(
      t('categories.archive.confirmTitle', { name: categoryLabel(category) }),
      t('categories.archive.confirmMessage', { name: categoryLabel(category) }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('categories.archive.action'), onPress: () => void run(category, true) },
      ],
    );
  };

  return { confirmArchive, restore: (category: Category) => void run(category, false) };
}
