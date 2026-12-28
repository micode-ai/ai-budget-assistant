import { useState } from 'react';
import { Modal, View, Text, TouchableOpacity, FlatList, Switch, Pressable, useWindowDimensions } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { formatCurrency } from '@budget/shared-utils';
import type { Project } from '@budget/shared-types';
import { useStyles, useTheme, type Theme } from '@/theme';
import { Button } from '@/components/shared/Button';
import { useAuthStore } from '@/stores/authStore';
import { useAccountStore } from '@/stores/accountStore';
import { useCategoryStore } from '@/stores/categoryStore';
import { useExpenseStore } from '@/stores/expenseStore';
import { addableExpenses, formatTotals, totalsByCurrency } from '@/features/projects/bulkAssignProject';
import { categoryLabel } from '@/utils/entityLabel';
import { isDesktopWeb } from '@/components/webLayout.constants';
import { createStyles as createSheetStyles } from './projectSheetStyles';

interface Props {
  project: Project;
  onClose: () => void;
}

/** "Add expenses" on a project screen. Mounted only while open, so it starts clean. */
export function AddExpensesToProjectModal({ project, onClose }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createSheetStyles);
  const frame = useStyles(createFrameStyles);
  const insets = useSafeAreaInsets();
  const desktop = isDesktopWeb(useWindowDimensions().width);
  const userId = useAuthStore((s) => s.user?.id);
  const accountId = useAccountStore((s) => s.currentAccountId);
  const getCategoryById = useCategoryStore((s) => s.getCategoryById);
  const expenses = useExpenseStore((s) => s.expenses);
  const isLoading = useExpenseStore((s) => s.isLoading);
  const pulled = useExpenseStore((s) => s.lastPullAccountId === accountId);
  const loadExpenses = useExpenseStore((s) => s.loadExpenses);
  const assign = useExpenseStore((s) => s.assignExpensesToProject);

  const hasDates = !!(project.startDate || project.endDate);
  const [withinDates, setWithinDates] = useState(hasDates);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const rows = addableExpenses(expenses, project, withinDates, userId);
  // Only what is on screen is added: a tick hidden by the date switch does not count.
  const chosen = rows.filter((e) => selected.has(e.id));
  const allSelected = rows.length > 0 && chosen.length === rows.length;

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const add = async () => {
    setSaving(true);
    setFailed(false);
    try {
      await assign(chosen.map((e) => e.id), project.id);
      onClose();
    } catch (e) {
      console.warn('[projects] adding expenses failed:', e instanceof Error ? e.message : String(e));
      setFailed(true);
      setSaving(false);
    }
  };

  // An empty list is only a fact once this account's expenses have arrived.
  const empty = isLoading ? (
    <Text style={styles.note}>{t('common.loading')}</Text>
  ) : rows.length === 0 && expenses.length === 0 && !pulled ? (
    <View>
      <Text style={styles.note}>{t('projects.expensesNotLoaded')}</Text>
      <Button label={t('common.retry')} variant="secondary" size="sm" onPress={() => void loadExpenses()} />
    </View>
  ) : (
    <Text style={styles.note}>{t('projects.noCandidates')}</Text>
  );

  return (
    <Modal visible transparent animationType={desktop ? 'fade' : 'slide'} onRequestClose={onClose}>
      <View style={[frame.overlay, desktop && frame.overlayDesktop]}>
        <Pressable style={frame.backdrop} onPress={onClose} accessibilityLabel={t('common.cancel')} />
        <View
          style={[frame.sheet, desktop && frame.panel, { paddingBottom: theme.spacing[5] + (desktop ? 0 : insets.bottom) }]}
        >
          <View style={styles.header}>
            <Text style={styles.title}>{t('projects.addExpenses')}</Text>
            <TouchableOpacity onPress={onClose} accessibilityRole="button">
              <Text style={styles.link}>{t('common.cancel')}</Text>
            </TouchableOpacity>
          </View>

          {hasDates && (
            <View style={frame.switchRow}>
              <Text style={styles.rowText}>{t('projects.onlyProjectDates')}</Text>
              <Switch value={withinDates} onValueChange={setWithinDates} />
            </View>
          )}
          {rows.length > 0 && (
            <TouchableOpacity
              onPress={() => setSelected(allSelected ? new Set() : new Set(rows.map((e) => e.id)))}
              accessibilityRole="button"
            >
              <Text style={styles.link}>{allSelected ? t('projects.clearSelection') : t('projects.selectAll')}</Text>
            </TouchableOpacity>
          )}

          <FlatList
            data={rows}
            keyExtractor={(e) => e.id}
            style={frame.list}
            extraData={selected}
            ListEmptyComponent={empty}
            renderItem={({ item }) => {
              const category = item.categoryId ? getCategoryById(item.categoryId) : undefined;
              const on = selected.has(item.id);
              return (
                <TouchableOpacity
                  style={styles.row}
                  onPress={() => toggle(item.id)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                >
                  <Ionicons
                    name={on ? 'checkbox' : 'square-outline'}
                    size={22}
                    color={on ? theme.colors.primary : theme.colors.textTertiary}
                  />
                  <View style={styles.rowMain}>
                    <Text style={styles.rowText} numberOfLines={1}>
                      {item.merchant || item.description || (category ? categoryLabel(category) : '—')}
                    </Text>
                    <Text style={styles.rowSub}>{new Date(item.date).toLocaleDateString()}</Text>
                  </View>
                  <Text style={styles.rowAmount}>{formatCurrency(item.amount, item.currencyCode)}</Text>
                </TouchableOpacity>
              );
            }}
          />

          {failed && <Text style={[styles.note, styles.danger]}>{t('projects.assignFailed')}</Text>}
          {chosen.length > 0 && (
            <Text style={styles.summary}>
              {t('projects.selectionSummary', { count: chosen.length, total: formatTotals(totalsByCurrency(chosen)) })}
            </Text>
          )}
          <Button label={t('projects.add')} onPress={() => void add()} disabled={chosen.length === 0} loading={saving} />
        </View>
      </View>
    </Modal>
  );
}

const createFrameStyles = (theme: Theme) => ({
  overlay: { flex: 1, justifyContent: 'flex-end' as const, backgroundColor: theme.colors.overlay },
  overlayDesktop: { justifyContent: 'center' as const, alignItems: 'center' as const, padding: theme.spacing[6] },
  backdrop: { position: 'absolute' as const, top: 0, right: 0, bottom: 0, left: 0 },
  sheet: {
    maxHeight: '85%' as const,
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.borderRadius['2xl'],
    borderTopRightRadius: theme.borderRadius['2xl'],
    padding: theme.spacing[5],
    gap: theme.spacing[2],
  },
  panel: { width: '100%' as const, maxWidth: 640, borderRadius: theme.borderRadius['2xl'] },
  switchRow: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const },
  list: { flexGrow: 0, flexShrink: 1 },
});
