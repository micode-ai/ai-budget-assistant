import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
} from 'react-native';
import { showAlert } from '@/utils/alert';
import { CreateProjectDialog } from '@/components/projects/CreateProjectDialog';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useProjectStore } from '@/stores/projectStore';
import { useAccountStore } from '@/stores/accountStore';
import type { Project } from '@budget/shared-types';
import { LoadGate } from '@/components/shared/LoadGate';
import { useListLoad } from '@/features/loading/useListLoad';
import { useTheme, useStyles, type Theme } from '@/theme';
import { SettingsScreenScroll } from '../SettingsScreenScroll';
import { fontFamilies } from '@/theme/typography';

/**
 * The projects screen's body: the active/archived project lists, plus the
 * sheet that creates one.
 *
 * Lifted out of `app/projects/index.tsx` — the second extraction whose route
 * was never under `app/settings/`, same as `tags/manage`. The route is now a
 * thin wrapper around `SettingsRoute`, with its `<Stack.Screen>` title kept as
 * a sibling in the route file — moving it here would be the one thing wave
 * 3's ruling forbids an extracted body.
 *
 * The same two mechanical differences from the original body as
 * `TagsSettings.tsx`: the outer `SafeAreaView` is gone (`SettingsScreenFrame`
 * supplies it full-page, same `edges={[]}`, same background) and the root
 * `ScrollView` is `SettingsScreenScroll` (a plain `View` in a pane, since the
 * shell owns the page scroll).
 *
 * **A third difference, and it is not mechanical: `loadProjects()` is now
 * keyed on `currentAccountId`, not `[]`.** A pane stays mounted across an
 * account switch — switching accounts from the desktop top bar does not
 * navigate away from `/projects` — so the old mount-once effect would go on
 * showing the previous account's projects after a switch. **This also changes
 * mobile behaviour**, for exactly the reason `TagsSettings.tsx` documents:
 * `currentAccountId` can change while this screen is open on a phone too (a
 * trip-invite deep link, the silent same-account fallback in
 * `loadAccountsFromServer`), and re-running `loadProjects()` on that change is
 * a correctness fix in both directions, not a desktop-only concern.
 *
 * The flash this keying would otherwise leave behind is already closed:
 * `projectStore.reset()` is wired into `accountStore.clearAccountScopedCaches()`
 * alongside `tagStore.reset()` (see that file, and `TagsSettings.tsx`'s own
 * comment, for the full accounting of why a reset beats accepting the flash).
 * That decision was made once, for both stores, in wave 4's first task — it is
 * inherited here, not re-litigated.
 *
 * Creating is the shared `CreateProjectDialog`.
 *
 * The one outbound push — a row opening `/projects/[id]` — is untouched: that
 * route is not extracted, not moved, and gets no dialog. Its only edit/delete
 * affordances live in that route's own `<Stack.Screen>` header.
 */
export function ProjectsSettings() {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const canEdit = useAccountStore((s) => s.canEdit());
  const currentAccountId = useAccountStore((s) => s.currentAccountId);
  const { loadProjects, getActiveProjects, getArchivedProjects, deleteProject } =
    useProjectStore();

  const status = useListLoad('projects', loadProjects);
  const [modalVisible, setModalVisible] = useState(false);
  useEffect(() => {
    loadProjects();
  }, [currentAccountId]);

  const handleDelete = (project: Project) => {
    showAlert(t('projects.deleteProject'), t('projects.confirmDelete'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => deleteProject(project.id) },
    ]);
  };

  const renderSection = (title: string, items: Project[], showAdd: boolean) => {
    if (items.length === 0 && !showAdd) return null;
    return (
      <>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{title}</Text>
          {showAdd && canEdit && (
            <TouchableOpacity onPress={() => setModalVisible(true)} hitSlop={8}>
              <Ionicons name="add-circle-outline" size={24} color={theme.colors.primary} />
            </TouchableOpacity>
          )}
        </View>
        <View style={styles.card}>
          {items.length === 0 && status !== 'ready' ? (
            <LoadGate failed={status === 'failed'} onRetry={() => void loadProjects()} rows={3} />
          ) : items.length === 0 ? (
            <Text style={styles.empty}>{t('projects.noProjects')}</Text>
          ) : (
            items.map((project, i) => (
              <React.Fragment key={project.id}>
                <View style={styles.row}>
                  <TouchableOpacity
                    style={styles.rowContent}
                    onPress={() => router.push(`/projects/${project.id}`)}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.colorDot, { backgroundColor: project.color || theme.colors.primary }]} />
                    <View style={styles.nameContainer}>
                      <Text style={styles.name}>{project.name}</Text>
                      {project.description ? (
                        <Text style={styles.sub} numberOfLines={1}>{project.description}</Text>
                      ) : null}
                      {project.budget ? (
                        <Text style={styles.budgetText}>
                          {t('projects.budget')}: {project.currencyCode || ''} {Number(project.budget).toFixed(2)}
                        </Text>
                      ) : null}
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={theme.colors.textTertiary} />
                  </TouchableOpacity>
                  {canEdit && (
                    <>
                      <View style={styles.separator} />
                      <TouchableOpacity onPress={() => handleDelete(project)} hitSlop={8}>
                        <Ionicons name="trash-outline" size={20} color={theme.colors.danger} />
                      </TouchableOpacity>
                    </>
                  )}
                </View>
                {i < items.length - 1 && <View style={styles.divider} />}
              </React.Fragment>
            ))
          )}
        </View>
      </>
    );
  };

  const active = getActiveProjects();
  const archived = getArchivedProjects();

  return (
    <>
      <SettingsScreenScroll style={styles.scrollView} contentContainerStyle={styles.content}>
        {renderSection(t('projects.activeProjects'), active, true)}
        {renderSection(t('projects.archivedProjects'), archived, false)}
      </SettingsScreenScroll>

      {modalVisible && <CreateProjectDialog onClose={() => setModalVisible(false)} />}
    </>
  );
}

const createStyles = (theme: Theme) => ({
  scrollView: { flex: 1 },
  content: { padding: theme.spacing[4], paddingBottom: theme.spacing[10] },
  sectionHeader: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    marginBottom: theme.spacing[2],
    marginTop: theme.spacing[4],
  },
  sectionTitle: { ...theme.textStyles.bodyMedium, color: theme.colors.textSecondary },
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
  rowContent: {
    flex: 1, flexDirection: 'row' as const, alignItems: 'center' as const,
  },
  colorDot: { width: 12, height: 12, borderRadius: 6 },
  nameContainer: { flex: 1, marginLeft: theme.spacing[3], marginRight: theme.spacing[2] },
  name: { ...theme.textStyles.body, fontFamily: fontFamilies.medium, color: theme.colors.textPrimary },
  sub: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary, marginTop: 2 },
  budgetText: { ...theme.textStyles.bodySm, color: theme.colors.primary, marginTop: 2 },
  separator: { width: theme.spacing[3] },
  divider: {
    height: 1, backgroundColor: theme.colors.divider, marginVertical: theme.spacing[2],
  },
  empty: {
    ...theme.textStyles.body, color: theme.colors.textTertiary,
    textAlign: 'center' as const, paddingVertical: theme.spacing[4],
  },
});
