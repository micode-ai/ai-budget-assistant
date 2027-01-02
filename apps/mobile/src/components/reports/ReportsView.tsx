import React from 'react';
import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useListLoad } from '@/features/loading/useListLoad';
import { useReportStore } from '@/stores/reportStore';
import { useTheme, useStyles, type Theme } from '@/theme';
import type { ReportsState } from '@/hooks/useReports';
import { ReportGeneratorSection } from './ReportGeneratorSection';
import { MonthlyDigestCard } from './MonthlyDigestCard';
import { RecentReportsList } from './RecentReportsList';

/**
 * The reports body (generator, digest, recent files). Layout-agnostic: the phone
 * route wraps it in a ScrollView; a desktop layout can place it in its own shell.
 */
export function ReportsView({ state }: { state: ReportsState }) {
  const theme = useTheme();
  const loadReports = useReportStore((s) => s.loadReports);
  const status = useListLoad('reports', loadReports);
  const styles = useStyles(createStyles);

  return (
    <>
      <ReportGeneratorSection {...state} />
      {state.digest && <MonthlyDigestCard digest={state.digest} currency={state.currency} />}
      <RecentReportsList
        reports={state.reports}
        status={status}
        onRetry={() => void loadReports()}
        onDownload={state.handleDownload}
        onShare={state.handleShare}
        onDelete={state.handleDelete}
      />
      {state.error && (
        <View style={styles.errorCard}>
          <Ionicons name="alert-circle-outline" size={18} color={theme.colors.danger} />
          <Text style={styles.errorText}>{state.error}</Text>
        </View>
      )}
    </>
  );
}

const createStyles = (theme: Theme) => ({
  errorCard: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    backgroundColor: theme.colors.dangerLight,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing[3],
    marginBottom: theme.spacing[4],
  },
  errorText: {
    ...theme.textStyles.bodySm,
    color: theme.colors.danger,
    flex: 1,
  },
});
