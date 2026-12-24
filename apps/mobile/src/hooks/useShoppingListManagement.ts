import { useState } from 'react';
import { Share } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useTranslation } from 'react-i18next';
import type { ShoppingList, ShoppingListTemplate } from '@budget/shared-types';
import type { NameModalState } from '@/components/shopping-list/ListNameModal';
import { parsePriceInput } from '@/features/shopping-list/listTotals';
import { useShoppingListStore } from '@/stores/shoppingListStore';
import { useShoppingListTemplateStore } from '@/stores/shoppingListTemplateStore';
import { showAlert } from '@/utils/alert';
import { shareLinkOrCopy } from '@/utils/shareLinkOrCopy';

/**
 * Everything about lists and templates on the shopping list screen: switching,
 * create / rename / archive / delete, the budget cap, the guest share link and
 * "my weekly staples", with the state of the sheets they use.
 */
export function useShoppingListManagement() {
  const { t } = useTranslation();

  const lists = useShoppingListStore((s) => s.lists);
  const activeListId = useShoppingListStore((s) => s.activeListId);
  const hydrate = useShoppingListStore((s) => s.hydrate);
  const setActiveList = useShoppingListStore((s) => s.setActiveList);
  const createList = useShoppingListStore((s) => s.createList);
  const renameList = useShoppingListStore((s) => s.renameList);
  const setBudgetCap = useShoppingListStore((s) => s.setBudgetCap);
  const archiveList = useShoppingListStore((s) => s.archiveList);
  const deleteList = useShoppingListStore((s) => s.deleteList);
  const shareList = useShoppingListStore((s) => s.shareList);
  const revokeShareLink = useShoppingListStore((s) => s.revokeShareLink);

  const templates = useShoppingListTemplateStore((s) => s.templates);
  const templatesLoading = useShoppingListTemplateStore((s) => s.isLoading);
  const loadTemplates = useShoppingListTemplateStore((s) => s.loadTemplates);
  const saveAsTemplate = useShoppingListTemplateStore((s) => s.saveAsTemplate);
  const renameTemplateAction = useShoppingListTemplateStore((s) => s.renameTemplate);
  const deleteTemplateAction = useShoppingListTemplateStore((s) => s.deleteTemplate);
  const applyTemplateAction = useShoppingListTemplateStore((s) => s.applyTemplate);

  const handleShareList = () => {
    if (!activeListId) return;
    showAlert(t('shoppingList.shareList'), undefined, [
      {
        text: t('shoppingList.shareListAction'),
        onPress: async () => {
          let url: string;
          try {
            url = await shareList(activeListId);
          } catch (e) {
            console.warn('Failed to create shopping list share link:', e);
            showAlert(t('common.error'), t('shoppingList.shareLinkFailed'));
            return;
          }
          // Only a failed create is an error. A desktop browser has no share
          // sheet, so the link is copied (or shown) instead of being lost.
          const outcome = await shareLinkOrCopy(url, {
            share: (u) => Share.share({ message: u }),
            copy: (u) => Clipboard.setStringAsync(u),
          });
          if (outcome === 'copied') showAlert(t('shoppingList.linkCopied'), url);
          else if (outcome === 'manual') showAlert(t('shoppingList.shareList'), url);
        },
      },
      {
        text: t('shoppingList.revokeLinkAction'),
        style: 'destructive',
        onPress: async () => {
          try {
            await revokeShareLink(activeListId);
            showAlert(t('shoppingList.linkRevoked'));
          } catch (e) {
            console.warn('Failed to revoke shopping list share link:', e);
            showAlert(t('common.error'), t('shoppingList.shareLinkFailed'));
          }
        },
      },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  };

  const [switcherVisible, setSwitcherVisible] = useState(false);
  const [nameModal, setNameModal] = useState<NameModalState | null>(null);

  const openSwitcher = () => setSwitcherVisible(true);
  const closeSwitcher = () => setSwitcherVisible(false);

  const handleSelectList = (id: string) => {
    setActiveList(id);
    closeSwitcher();
  };

  const openCreateList = () => setNameModal({ mode: 'create', value: '' });
  const openRenameList = (list: ShoppingList) =>
    setNameModal({ mode: 'rename', id: list.id, value: list.name });
  const closeNameModal = () => setNameModal(null);

  const handleSaveNameModal = () => {
    if (!nameModal) return;
    const trimmed = nameModal.value.trim();
    if (nameModal.mode === 'budgetCap') {
      const cap = parsePriceInput(trimmed);
      // undefined = not a valid amount: keep the sheet open instead of dropping the input.
      if (cap !== undefined && nameModal.id) {
        setBudgetCap(nameModal.id, cap);
        closeNameModal();
      }
      return;
    }
    if (!trimmed) {
      closeNameModal();
      return;
    }
    if (nameModal.mode === 'create') {
      createList(trimmed);
    } else if (nameModal.mode === 'rename' && nameModal.id) {
      renameList(nameModal.id, trimmed);
    } else if (nameModal.mode === 'saveTemplate') {
      if (activeList && activeList.items.length > 0) {
        saveAsTemplate(
          trimmed,
          activeList.items.map((it) => ({ rawLabel: it.rawLabel, canonicalName: it.canonicalName }))
        );
      }
    } else if (nameModal.mode === 'renameTemplate' && nameModal.id) {
      renameTemplateAction(nameModal.id, trimmed);
    }
    closeNameModal();
  };

  const handleArchiveList = (list: ShoppingList) => {
    showAlert(t('shoppingList.archiveList'), t('shoppingList.archiveListConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('shoppingList.archiveList'),
        style: 'destructive',
        onPress: () => archiveList(list.id),
      },
    ]);
  };

  const handleDeleteListRow = (list: ShoppingList) => {
    showAlert(t('shoppingList.deleteList'), t('shoppingList.deleteListConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => deleteList(list.id) },
    ]);
  };

  // ─── "My weekly staples" templates bottom sheet ────────────────────────────
  // Save/rename/apply: all members. Delete: canEdit only — mirrors the list
  // switcher's own archive/delete split above.
  const [templatesVisible, setTemplatesVisible] = useState(false);
  const activeList = lists.find((l) => l.id === activeListId);
  const canSaveCurrentAsTemplate = (activeList?.items.length ?? 0) > 0;

  const openTemplates = () => {
    setTemplatesVisible(true);
    loadTemplates();
  };
  const closeTemplates = () => setTemplatesVisible(false);

  const openSaveCurrentAsTemplate = () => setNameModal({ mode: 'saveTemplate', value: '' });
  const openRenameTemplate = (template: ShoppingListTemplate) =>
    setNameModal({ mode: 'renameTemplate', id: template.id, value: template.name });

  const handleApplyTemplate = async (template: ShoppingListTemplate) => {
    if (!activeListId) return;
    closeTemplates();
    const result = await applyTemplateAction(template.id, activeListId);
    if (!result) return;
    // The apply happened server-side (not through the offline-first item
    // queue), so pull the active list's new state before showing it.
    await hydrate();
    if (result.addedCount === 0) {
      showAlert(t('shoppingList.templateApplied'), t('shoppingList.templateAllAlreadyOnList'));
    } else if (result.skippedCount > 0) {
      showAlert(
        t('shoppingList.templateApplied'),
        t('shoppingList.templateAppliedSomeSkipped', {
          added: result.addedCount,
          skipped: result.skippedCount,
        })
      );
    }
  };

  const handleDeleteTemplateRow = (template: ShoppingListTemplate) => {
    showAlert(t('shoppingList.deleteTemplate'), t('shoppingList.deleteTemplateConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => deleteTemplateAction(template.id),
      },
    ]);
  };

  const openBudgetCap = (listId: string, cap: number | null) =>
    setNameModal({ mode: 'budgetCap', id: listId, value: cap != null ? String(cap) : '' });
  const changeNameValue = (value: string) => setNameModal((m) => (m ? { ...m, value } : m));

  return {
    handleShareList,
    switcherVisible,
    openSwitcher,
    closeSwitcher,
    handleSelectList,
    nameModal,
    changeNameValue,
    openCreateList,
    openRenameList,
    openBudgetCap,
    closeNameModal,
    handleSaveNameModal,
    handleArchiveList,
    handleDeleteListRow,
    templates,
    templatesLoading,
    templatesVisible,
    canSaveCurrentAsTemplate,
    openTemplates,
    closeTemplates,
    openSaveCurrentAsTemplate,
    openRenameTemplate,
    handleApplyTemplate,
    handleDeleteTemplateRow,
  };
}
