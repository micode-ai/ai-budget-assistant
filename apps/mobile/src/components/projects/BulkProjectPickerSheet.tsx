import { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { useStyles, useTheme } from '@/theme';
import { Button } from '@/components/shared/Button';
import { useAuthStore } from '@/stores/authStore';
import { useProjectStore } from '@/stores/projectStore';
import { useExpenseStore } from '@/stores/expenseStore';
import { formatTotals, planProjectAssign } from '@/features/projects/bulkAssignProject';
import { projectLabel } from '@/utils/entityLabel';
import { CreateProjectDialog } from './CreateProjectDialog';
import { createStyles } from './projectSheetStyles';

interface Props {
  selectedIds: Set<string>;
  onConfirm: (projectId: string | null) => void;
  onClose: () => void;
}

/**
 * The body of the bulk "Set project" picker, chrome-free like `BulkPetPickerSheet`.
 * Two steps: choose, then see how much is added or moved before confirming.
 */
export function BulkProjectPickerSheet({ selectedIds, onConfirm, onClose }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const userId = useAuthStore((s) => s.user?.id);
  const projects = useProjectStore((s) => s.projects);
  const loadProjects = useProjectStore((s) => s.loadProjects);
  const expenses = useExpenseStore((s) => s.expenses);
  // `undefined` = still choosing; `null` = "remove from project".
  const [target, setTarget] = useState<string | null | undefined>(undefined);
  const [creating, setCreating] = useState(false);

  // Only when there are none: a reload blanks the list on web for a moment and may
  // swap a new project's local id for the server's while it is being picked.
  useEffect(() => {
    if (useProjectStore.getState().projects.length === 0) void loadProjects();
  }, [loadProjects]);

  const active = projects.filter((p) => !p.isArchived && !p.isDeleted);
  const removal = planProjectAssign(expenses, selectedIds, null, userId);
  const plan = target === undefined ? null : planProjectAssign(expenses, selectedIds, target, userId);
  const targetProject = active.find((p) => p.id === target);

  const header = (title: string) => (
    <View style={styles.header}>
      <Text style={styles.title}>{title}</Text>
      <TouchableOpacity onPress={onClose} accessibilityRole="button">
        <Text style={styles.link}>{t('common.cancel')}</Text>
      </TouchableOpacity>
    </View>
  );

  if (plan) {
    return (
      <>
        {header(
          target === null
            ? t('projects.removeFromProject')
            : t('projects.assignTo', { name: targetProject ? projectLabel(targetProject) : '' }),
        )}
        {plan.ids.length === 0 ? (
          <Text style={styles.note}>{t('projects.nothingToChange')}</Text>
        ) : (
          <>
            <Text style={styles.summary}>
              {t('projects.selectionSummary', { count: plan.ids.length, total: formatTotals(plan.totals) || '—' })}
            </Text>
            {plan.moved > 0 && <Text style={styles.note}>{t('projects.movedNote', { count: plan.moved })}</Text>}
          </>
        )}
        <View style={styles.actions}>
          <Button label={t('common.back')} variant="secondary" onPress={() => setTarget(undefined)} style={styles.action} />
          <Button
            label={t('common.confirm')}
            disabled={plan.ids.length === 0}
            onPress={() => onConfirm(target as string | null)}
            style={styles.action}
          />
        </View>
      </>
    );
  }

  return (
    <>
      {header(t('projects.setProject'))}
      <ScrollView style={styles.list}>
        {active.map((p) => (
          <TouchableOpacity key={p.id} style={styles.row} onPress={() => setTarget(p.id)} accessibilityRole="button">
            <View style={[styles.dot, { backgroundColor: p.color || theme.colors.primary }]} />
            <Text style={styles.rowText}>{projectLabel(p)}</Text>
          </TouchableOpacity>
        ))}
        {active.length === 0 && (
          <TouchableOpacity
            style={styles.row}
            onPress={() => setCreating(true)}
            accessibilityRole="button"
          >
            <Ionicons name="add-circle-outline" size={18} color={theme.colors.primary} />
            <Text style={styles.rowText}>{t('projects.createProject')}</Text>
          </TouchableOpacity>
        )}
        {removal.ids.length > 0 && (
          <TouchableOpacity style={styles.row} onPress={() => setTarget(null)} accessibilityRole="button">
            <Ionicons name="close-circle-outline" size={18} color={theme.colors.danger} />
            <Text style={[styles.rowText, styles.danger]}>{t('projects.removeFromProject')}</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
      {creating && <CreateProjectDialog onClose={() => setCreating(false)} onCreated={(p) => setTarget(p.id)} />}
    </>
  );
}
