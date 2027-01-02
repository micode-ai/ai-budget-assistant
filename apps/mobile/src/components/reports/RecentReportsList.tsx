import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import type { ReportListItem } from '@budget/shared-types';
import { LoadGate } from '@/components/shared/LoadGate';
import type { LoadStatus } from '@/features/loading/loadStatus';
import { useTheme, useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';

type Props = {
  reports: ReportListItem[];
  /** "No reports" is a claim, so it is made only when this is `ready`. */
  status: LoadStatus;
  onRetry: () => void;
  onDownload: (report: ReportListItem) => void;
  onShare: (report: ReportListItem) => void;
  onDelete: (report: ReportListItem) => void;
};

export function RecentReportsList({ reports, status, onRetry, onDownload, onShare, onDelete }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{t('reports.recentReports')}</Text>
      {reports.length === 0 && status !== 'ready' ? (
        <LoadGate failed={status === 'failed'} onRetry={onRetry} rows={2} />
      ) : reports.length === 0 ? (
        <View style={styles.emptyCard}>
          <Ionicons name="document-outline" size={40} color={theme.colors.textDisabled} />
          <Text style={styles.emptyText}>{t('reports.noReports')}</Text>
        </View>
      ) : (
        reports.map((report) => (
          <View key={report.id} style={styles.reportItem}>
            <View style={styles.reportIcon}>
              <Ionicons
                name={
                  report.format === 'pdf'
                    ? 'document-outline'
                    : report.format === 'excel'
                      ? 'grid-outline'
                      : 'document-text-outline'
                }
                size={20}
                color={theme.colors.primary}
              />
            </View>
            <View style={styles.reportInfo}>
              <Text style={styles.reportName} numberOfLines={1}>
                {report.fileName}
              </Text>
              <Text style={styles.reportMeta}>
                {report.format.toUpperCase()} · {new Date(report.createdAt).toLocaleDateString()}
                {report.fileSize ? ` · ${(report.fileSize / 1024).toFixed(0)} KB` : ''}
              </Text>
            </View>
            <TouchableOpacity onPress={() => onDownload(report)} style={styles.reportAction}>
              <Ionicons name="download-outline" size={20} color={theme.colors.textTertiary} />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => onShare(report)} style={styles.reportAction}>
              <Ionicons name="share-outline" size={20} color={theme.colors.textTertiary} />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => onDelete(report)} style={styles.reportAction}>
              <Ionicons name="trash-outline" size={20} color={theme.colors.danger} />
            </TouchableOpacity>
          </View>
        ))
      )}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  section: {
    marginBottom: theme.spacing[6],
  },
  sectionTitle: {
    ...theme.textStyles.h3,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[3],
  },
  reportItem: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[3.5],
    marginBottom: theme.spacing[2],
    gap: theme.spacing[3],
  },
  reportIcon: {
    width: 40,
    height: 40,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primaryLight,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  reportInfo: {
    flex: 1,
  },
  reportAction: {
    padding: theme.spacing[1],
  },
  reportName: {
    ...theme.textStyles.body,
    color: theme.colors.textPrimary,
    fontFamily: fontFamilies.medium,
  },
  reportMeta: {
    ...theme.textStyles.caption,
    color: theme.colors.textTertiary,
    marginTop: theme.spacing[0.5],
  },
  emptyCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[8],
    alignItems: 'center' as const,
    gap: theme.spacing[3],
  },
  emptyText: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textTertiary,
  },
});
