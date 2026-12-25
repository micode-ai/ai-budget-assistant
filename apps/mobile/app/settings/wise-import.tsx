import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import { showAlert } from '@/utils/alert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { api } from '@/services/api';
import { useImportStore } from '@/stores/importStore';

/** Picks a Wise export; the rows are reviewed and saved on the shared bank import preview. */
export default function WiseImportScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [parsing, setParsing] = useState(false);

  const handlePickFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/csv', 'text/comma-separated-values', '*/*'],
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;

      const asset = result.assets[0];
      setParsing(true);
      const preview = await api.importWisePreview({
        uri: asset.uri,
        name: asset.name ?? 'wise-export.csv',
        type: 'text/csv',
      });
      const store = useImportStore.getState();
      store.reset();
      store.setPreview(preview);
      router.replace('/settings/import/preview');
    } catch (err) {
      setParsing(false);
      showAlert(t('wiseImport.error.parseFailed'), err instanceof Error ? err.message : String(err));
    }
  };

  if (!parsing) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <View style={styles.idleContent}>
          <View style={styles.iconHero}>
            <Ionicons name="swap-horizontal-outline" size={48} color="#00b9ff" />
          </View>

          <Text style={styles.title}>{t('wiseImport.title')}</Text>
          <Text style={styles.subtitle}>{t('wiseImport.subtitle')}</Text>

          <View style={styles.helpCard}>
            <Ionicons name="information-circle-outline" size={20} color={theme.colors.info} style={styles.helpIcon} />
            <Text style={styles.helpText}>{t('wiseImport.help.where')}</Text>
          </View>

          <TouchableOpacity style={styles.primaryButton} onPress={handlePickFile} activeOpacity={0.8}>
            <Ionicons name="document-outline" size={20} color={theme.colors.textInverse} style={styles.buttonIcon} />
            <Text style={styles.primaryButtonText}>{t('wiseImport.pickFile')}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={styles.loadingLabel}>{t('wiseImport.parsing')}</Text>
      </View>
    </SafeAreaView>
  );
}

const createStyles = (theme: Theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },

  centered: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing[3],
  },
  loadingLabel: {
    ...theme.textStyles.body,
    color: theme.colors.textSecondary,
  },

  idleContent: {
    flex: 1,
    padding: theme.spacing[6],
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  iconHero: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#00b9ff18',
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    marginBottom: theme.spacing[5],
  },
  title: {
    ...theme.textStyles.h2,
    color: theme.colors.textPrimary,
    textAlign: 'center' as const,
    marginBottom: theme.spacing[2],
  },
  subtitle: {
    ...theme.textStyles.body,
    color: theme.colors.textSecondary,
    textAlign: 'center' as const,
    marginBottom: theme.spacing[6],
  },
  helpCard: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[4],
    marginBottom: theme.spacing[6],
    gap: theme.spacing[2],
    alignSelf: 'stretch' as const,
  },
  helpIcon: {
    marginTop: 1,
    flexShrink: 0,
  },
  helpText: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
    flex: 1,
  },

  primaryButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing[3],
    alignSelf: 'stretch' as const,
    gap: theme.spacing[2],
  },
  primaryButtonText: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textInverse,
  },
  buttonIcon: {
    flexShrink: 0,
  },
});
