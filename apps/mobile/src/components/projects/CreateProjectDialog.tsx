import { useState } from 'react';
import { View, Text, TextInput, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import type { Project } from '@budget/shared-types';
import { SheetDialog } from '@/components/SheetDialog';
import { Button } from '@/components/shared/Button';
import { useProjectStore } from '@/stores/projectStore';
import { showAlert } from '@/utils/alert';
import { parseAmount } from '@/utils/amount';
import { useTheme, useStyles, type Theme } from '@/theme';
import { readableOn } from '@/theme/deriveAccent';

const TITLE_ID = 'create-project-title';

const PROJECT_COLORS = [
  '#6366F1', '#EF4444', '#F59E0B', '#10B981', '#3B82F6',
  '#8B5CF6', '#EC4899', '#14B8A6', '#F97316', '#6B7280',
  '#FF6B6B', '#4ECDC4',
];

interface Props {
  onClose: () => void;
  onCreated?: (project: Project) => void;
}

/**
 * The one "Create project" form. A dialog and not a route: it is opened from inside other dialogs
 * (the expense form, the bulk picker), and a pushed page lands underneath them.
 * Mounted only while open, so each opening starts empty.
 */
export function CreateProjectDialog({ onClose, onCreated }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const createProject = useProjectStore((s) => s.createProject);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [budget, setBudget] = useState('');
  const [color, setColor] = useState(PROJECT_COLORS[0]);
  const [saving, setSaving] = useState(false);

  const create = async () => {
    if (saving || !name.trim()) return;
    setSaving(true);
    let project: Project;
    try {
      project = await createProject({
        name: name.trim(),
        description: description.trim() || undefined,
        color,
        budget: budget ? parseAmount(budget) : undefined,
      });
    } catch {
      setSaving(false);
      showAlert(t('common.error'), t('common.retry'));
      return;
    }
    onCreated?.(project);
    onClose();
  };

  return (
    <SheetDialog visible onClose={onClose} titleId={TITLE_ID} keyboardAvoiding>
      <Text nativeID={TITLE_ID} style={styles.title}>
        {t('projects.createProject')}
      </Text>
      <TextInput
        style={styles.input}
        value={name}
        onChangeText={setName}
        placeholder={t('projects.projectName')}
        placeholderTextColor={theme.colors.textTertiary}
        autoFocus
        maxLength={100}
        onSubmitEditing={create}
      />
      <TextInput
        style={[styles.input, styles.multiline]}
        value={description}
        onChangeText={setDescription}
        placeholder={t('projects.description')}
        placeholderTextColor={theme.colors.textTertiary}
        multiline
        maxLength={500}
      />
      <TextInput
        style={styles.input}
        value={budget}
        onChangeText={setBudget}
        placeholder={t('projects.budget')}
        placeholderTextColor={theme.colors.textTertiary}
        keyboardType="decimal-pad"
      />
      <View style={styles.colors}>
        {PROJECT_COLORS.map((c) => (
          <Pressable
            key={c}
            onPress={() => setColor(c)}
            accessibilityRole="radio"
            accessibilityLabel={`${t('projects.color')} ${c}`}
            accessibilityState={{ selected: c === color }}
            style={[styles.color, { backgroundColor: c }]}
          >
            {c === color && <Ionicons name="checkmark" size={18} color={readableOn(c)} />}
          </Pressable>
        ))}
      </View>
      <View style={styles.actions}>
        <Button label={t('common.cancel')} variant="secondary" onPress={onClose} style={styles.action} />
        <Button
          label={t('projects.createProject')}
          onPress={create}
          disabled={saving || !name.trim()}
          style={styles.action}
        />
      </View>
    </SheetDialog>
  );
}

const createStyles = (theme: Theme) => ({
  title: { ...theme.textStyles.h3, color: theme.colors.textPrimary, marginBottom: theme.spacing[4] },
  input: {
    ...theme.textStyles.body,
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[4],
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[3],
  },
  multiline: { minHeight: 72, textAlignVertical: 'top' as const },
  colors: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing[2.5],
    marginTop: theme.spacing[1],
    marginBottom: theme.spacing[6],
  },
  color: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  actions: { flexDirection: 'row' as const, gap: theme.spacing[3] },
  action: { flex: 1 },
});
