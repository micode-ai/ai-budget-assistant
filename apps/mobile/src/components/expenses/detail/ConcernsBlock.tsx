import { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useProjectStore } from '@/stores/projectStore';
import { FormChip } from '@/components/shared/FormChip';
import { CreateProjectDialog } from '@/components/projects/CreateProjectDialog';
import type { ExpenseChildSelection } from '@/hooks/useExpenseChildSelection';
import type { PetCostDraft } from '@/hooks/usePetCostDraft';
import type { VehicleCostDraft } from '@/hooks/useVehicleCostDraft';
import { useTheme, useStyles, type Theme } from '@/theme';
import { PetKindFields, VehicleCostFields } from './CostFields';

/** Chips drawn before "Show all"; a chosen one is always drawn. */
const VISIBLE = 8;

interface Props {
  childSelection: ExpenseChildSelection;
  pet: PetCostDraft;
  car: VehicleCostDraft;
  projectId: string | null;
  onProjectChange: (id: string | null) => void;
}

/**
 * "Concerns": whom or what an expense is for — children, a pet, a car, a project — as one row of
 * chips (ABA-1081). They were four different controls, two of which saved on their own while the
 * form's Cancel was still on screen. Everything here is a draft; the form's Save writes it.
 */
export function ConcernsBlock({ childSelection, pet, car, projectId, onProjectChange }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const projects = useProjectStore((s) => s.projects);
  const [showAll, setShowAll] = useState(false);
  const [projectsOpen, setProjectsOpen] = useState(false);
  const [creatingProject, setCreatingProject] = useState(false);

  const { kids, selected, onChange } = childSelection;
  // An archived child stays visible only on the expense that already names it.
  const children = kids.children.filter((c) => !c.archivedAt || selected.includes(c.id));
  const project = projects.find((p) => p.id === projectId);
  const pickable = projects.filter((p) => (!p.isArchived && !p.isDeleted) || p.id === projectId);

  const chips = [
    ...children.map((c) => ({
      key: `child-${c.id}`,
      icon: 'person-outline' as const,
      label: c.name || t('children.unnamed'),
      selected: selected.includes(c.id),
      disabled: false,
      onPress: () =>
        void onChange(selected.includes(c.id) ? selected.filter((x) => x !== c.id) : [...selected, c.id]),
    })),
    ...pet.pets.map((p) => ({
      key: `pet-${p.id}`,
      icon: 'paw-outline' as const,
      label: p.name,
      selected: pet.petId === p.id,
      // Not known yet (or failed) is not "none": picking here would overwrite what we cannot see.
      disabled: pet.status !== 'ready',
      onPress: () => pet.pick(pet.petId === p.id ? null : p.id),
    })),
    ...car.vehicles.map((v) => ({
      key: `car-${v.id}`,
      icon: 'car-outline' as const,
      label: v.name,
      selected: car.vehicleId === v.id,
      disabled: car.status !== 'ready',
      onPress: () => car.pick(car.vehicleId === v.id ? null : v.id),
    })),
  ];
  const shown = showAll ? chips : chips.filter((c, i) => i < VISIBLE || c.selected);
  const loadFailed = kids.loadFailed || pet.loadFailed || car.loadFailed;
  const retry = () => {
    if (kids.loadFailed) kids.reload();
    if (pet.loadFailed) pet.reload();
    if (car.loadFailed) car.reload();
  };

  const chosenPet = pet.pets.find((p) => p.id === pet.petId);
  const chosenCar = car.vehicles.find((v) => v.id === car.vehicleId);

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{t('expenseDetail.concerns')}</Text>
      <View style={styles.chips}>
        {shown.map(({ key, ...chip }) => (
          <FormChip key={key} role="checkbox" {...chip} />
        ))}
        {shown.length < chips.length && (
          <FormChip
            label={t('expenseDetail.showMore', { count: chips.length - shown.length })}
            onPress={() => setShowAll(true)}
          />
        )}
        <FormChip
          icon="folder-outline"
          label={project?.name ?? t('expenseDetail.project')}
          selected={!!project}
          onPress={() => setProjectsOpen((v) => !v)}
        />
      </View>

      {loadFailed && (
        <Pressable style={styles.failed} onPress={retry} accessibilityRole="button">
          <Ionicons name="refresh" size={16} color={theme.colors.textSecondary} />
          <Text style={styles.failedText}>{t('expenseDetail.linksLoadFailed')}</Text>
          <Text style={styles.retry}>{t('common.retry')}</Text>
        </Pressable>
      )}

      {projectsOpen && (
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>{t('projects.title')}</Text>
          <View style={styles.chips}>
            {pickable.map((p) => (
              <FormChip
                key={p.id}
                role="radio"
                label={p.name}
                selected={p.id === projectId}
                onPress={() => onProjectChange(p.id === projectId ? null : p.id)}
              />
            ))}
            <FormChip
              icon="add"
              label={t('projects.createProject')}
              onPress={() => setCreatingProject(true)}
            />
          </View>
        </View>
      )}
      {creatingProject && (
        <CreateProjectDialog onClose={() => setCreatingProject(false)} onCreated={(p) => onProjectChange(p.id)} />
      )}
      {chosenPet && (
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>{chosenPet.name}</Text>
          <PetKindFields draft={pet} />
          {pet.cost?.source === 'category' && pet.cost.petId === pet.petId && pet.cost.kind === pet.kind && (
            <Text style={styles.note}>{t('pets.byCategoryRule')}</Text>
          )}
        </View>
      )}
      {chosenCar && (
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>{chosenCar.name}</Text>
          <VehicleCostFields draft={car} />
        </View>
      )}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[4],
    gap: theme.spacing[3],
    ...theme.shadows.sm,
  },
  title: { ...theme.textStyles.bodySmMedium, color: theme.colors.textSecondary },
  chips: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: theme.spacing[2] },
  panel: {
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[3],
    gap: theme.spacing[2.5],
  },
  panelTitle: { ...theme.textStyles.bodySmMedium, color: theme.colors.textPrimary },
  note: { ...theme.textStyles.caption, color: theme.colors.textSecondary },
  failed: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing[2], minHeight: 44 },
  failedText: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary, flex: 1 },
  retry: { ...theme.textStyles.bodySmMedium, color: theme.colors.primary },
});
