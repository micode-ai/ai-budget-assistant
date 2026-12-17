import React from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';

interface Props {
  selectedCount: number;
  committing: boolean;
  onImport: () => void;
}

export default function ImportPreviewFooter({ selectedCount, committing, onImport }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const disabled = selectedCount === 0 || committing;
  return (
    <View style={styles.previewFooter}>
      <TouchableOpacity
        style={[styles.primaryButton, disabled && styles.primaryButtonDisabled]}
        onPress={onImport}
        disabled={disabled}
        activeOpacity={0.8}
      >
        {committing ? (
          <ActivityIndicator color={theme.colors.textInverse} />
        ) : (
          <Text style={styles.primaryButtonText}>
            {t('common.import')} ({selectedCount})
          </Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  previewFooter: {
    padding: theme.spacing[4],
    backgroundColor: theme.colors.surface,
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
  },
  primaryButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing[3],
    alignSelf: 'stretch' as const,
  },
  primaryButtonDisabled: {
    opacity: 0.4,
  },
  primaryButtonText: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textInverse,
  },
});
