import { useState } from 'react';
import { View, Text, TouchableOpacity, Switch, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useReportStore } from '@/stores/reportStore';
import { useTheme, useStyles, type Theme } from '@/theme';
import { showAlert } from '@/utils/alert';

const REFUSAL_KEYS: Record<string, string> = {
  EXPORT_RATE_LIMITED: 'dataExport.rateLimited',
  EXPORT_BUSY: 'dataExport.busy',
};

/** "Take everything with you": one ZIP across every account. Phone and desktop settings. */
export function ExportAllDataCard() {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const exportAllData = useReportStore((s) => s.exportAllData);
  const isExporting = useReportStore((s) => s.isExportingAll);
  const [includeReceipts, setIncludeReceipts] = useState(false);

  const handleExport = async () => {
    const result = await exportAllData(includeReceipts);
    if (result.status === 'saved') {
      showAlert(t('common.success'), t('dataExport.savedTo', { location: result.location }));
    } else if (result.status === 'shared') {
      showAlert(t('common.success'), t('dataExport.shared'));
    } else if (result.status === 'error') {
      const code = 'code' in result ? result.code : undefined;
      showAlert(t('common.error'), t((code && REFUSAL_KEYS[code]) || 'dataExport.failed'));
    }
    // 'cancelled': the user backed out of the folder picker, so say nothing.
  };

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{t('dataExport.sectionTitle')}</Text>
      <View style={styles.card}>
        <Text style={styles.desc}>{t('dataExport.description')}</Text>
        <View style={styles.divider} />
        <View style={styles.row}>
          <Text style={styles.label}>{t('dataExport.includeReceipts')}</Text>
          <Switch
            value={includeReceipts}
            onValueChange={setIncludeReceipts}
            disabled={isExporting}
            accessibilityLabel={t('dataExport.includeReceipts')}
            trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
          />
        </View>
        <View style={styles.divider} />
        <TouchableOpacity
          style={styles.row}
          onPress={handleExport}
          disabled={isExporting}
          accessibilityRole="button"
        >
          <View style={styles.action}>
            <Ionicons name="archive-outline" size={18} color={theme.colors.textSecondary} />
            <Text style={styles.label}>{isExporting ? t('dataExport.exporting') : t('dataExport.button')}</Text>
          </View>
          {isExporting ? (
            <ActivityIndicator size="small" color={theme.colors.primary} />
          ) : (
            <Ionicons name="chevron-forward" size={18} color={theme.colors.textTertiary} />
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  section: {
    marginBottom: theme.spacing[6],
  },
  sectionTitle: {
    ...theme.textStyles.label,
    color: theme.colors.textTertiary,
    marginBottom: theme.spacing[3],
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[4],
  },
  desc: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textTertiary,
  },
  row: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    minHeight: 32,
  },
  action: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    flexShrink: 1,
  },
  label: {
    ...theme.textStyles.body,
    color: theme.colors.textSecondary,
    flexShrink: 1,
  },
  divider: {
    height: 1,
    backgroundColor: theme.colors.divider,
    marginVertical: theme.spacing[3],
  },
});
