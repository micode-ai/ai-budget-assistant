import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { showAlert } from '@/utils/alert';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { router } from 'expo-router';
import { useProjectStore } from '../stores/projectStore';
import { useTheme, type Theme } from '../theme/ThemeContext';
import { useStyles } from '../theme/useStyles';
import { readableOn } from '../theme/deriveAccent';

interface ProjectPickerProps {
  selectedProjectId?: string | null;
  onProjectChange: (projectId: string | null) => void;
}

export const ProjectPicker: React.FC<ProjectPickerProps> = ({
  selectedProjectId,
  onProjectChange,
}) => {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useStyles(createStyles);
  const { projects, deleteProject } = useProjectStore();
  const activeProjects = useMemo(
    () => projects.filter(p => !p.isArchived && !p.isDeleted),
    [projects],
  );

  const handleDeleteProject = (projectId: string, projectName: string) => {
    showAlert(
      t('projects.deleteProject') || 'Delete Project',
      t('projects.confirmDelete') || 'Are you sure you want to delete this project?',
      [
        { text: t('common.cancel') || 'Cancel', style: 'cancel' },
        {
          text: t('common.delete') || 'Delete',
          style: 'destructive',
          onPress: () => {
            if (selectedProjectId === projectId) {
              onProjectChange(null);
            }
            deleteProject(projectId);
          },
        },
      ],
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{t('projects.addToProject') || 'Add to Project'}</Text>
      {activeProjects.length === 0 ? (
        <TouchableOpacity
          style={styles.createBtn}
          onPress={() => router.push('/projects/new')}
        >
          <Ionicons name="add-circle-outline" size={18} color={colors.primary} />
          <Text style={styles.createBtnText}>{t('projects.createProject') || 'Create Project'}</Text>
        </TouchableOpacity>
      ) : (
        <View style={styles.projectList}>
          {selectedProjectId && (
            <TouchableOpacity
              style={styles.clearBtn}
              onPress={() => onProjectChange(null)}
            >
              <Ionicons name="close-circle" size={16} color={colors.textTertiary} />
              <Text style={styles.clearText}>{t('common.clear') || 'Clear'}</Text>
            </TouchableOpacity>
          )}
          {activeProjects.map(project => (
            <TouchableOpacity
              key={project.id}
              style={[
                styles.projectChip,
                selectedProjectId === project.id && {
                  backgroundColor: project.color || colors.primary,
                  borderColor: project.color || colors.primary,
                },
              ]}
              onPress={() =>
                onProjectChange(selectedProjectId === project.id ? null : project.id)
              }
              onLongPress={() => handleDeleteProject(project.id, project.name)}
            >
              {project.icon && (
                <Ionicons
                  name={(project.icon as any) || 'folder-outline'}
                  size={14}
                  color={
                    selectedProjectId === project.id
                      ? readableOn(project.color || colors.primary)
                      : project.color || colors.textLink
                  }
                />
              )}
              <Text
                style={[
                  styles.projectText,
                  selectedProjectId === project.id
                    ? { color: readableOn(project.color || colors.primary) }
                    : { color: project.color || colors.textLink },
                ]}
              >
                {project.name}
              </Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            style={styles.addBtn}
            onPress={() => router.push('/projects/new')}
            accessibilityRole="button"
            accessibilityLabel={t('projects.createProject') || 'Create Project'}
            hitSlop={5}
          >
            <Ionicons name="add" size={16} color={colors.primary} />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const createStyles = (theme: Theme) => ({
  container: {
    marginVertical: 8,
  },
  label: {
    ...theme.textStyles.bodyMedium,
    fontFamily: theme.fonts.semiBold,
    color: theme.colors.textSecondary,
    marginBottom: 8,
  },
  projectList: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
  },
  projectChip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    marginRight: 8,
    marginBottom: 8,
    gap: 4,
  },
  projectText: {
    ...theme.textStyles.bodySmMedium,
  },
  clearBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingHorizontal: 8,
    paddingVertical: 8,
    marginRight: 8,
    marginBottom: 8,
    gap: 4,
  },
  clearText: {
    ...theme.textStyles.caption,
    color: theme.colors.textTertiary,
  },
  createBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: theme.colors.primary,
    borderStyle: 'dashed' as const,
    gap: 6,
    alignSelf: 'flex-start' as const,
  },
  createBtnText: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textLink,
  },
  addBtn: {
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    width: 34,
    height: 34,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    marginBottom: 8,
  },
});
